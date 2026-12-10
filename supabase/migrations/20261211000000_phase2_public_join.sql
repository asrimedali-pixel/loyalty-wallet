-- =============================================================================
-- PHASE 2: the public customer page (yoursite.ma/{slug})
--
-- Customers have no login. The page reaches the database ONLY through the
-- three functions below. Each one checks its input and returns just what the
-- page needs, so visitors still cannot read the tables directly (the security
-- rules from the first migration stay as they are).
--
--   get_public_card(slug)          the business's card design (public info)
--   join_program(slug, name, ...)  creates the customer + their card
--   get_my_card(serial, token)     one card, only with its secret token
--
-- Run this in the Supabase SQL Editor AFTER 20261210000000_initial_schema.sql.
-- It only adds things; it changes no existing data.
-- =============================================================================

-- Speeds up "how many people joined in the last minute" (flood guard below)
-- and, later, the "new customers" numbers on the dashboard.
create index if not exists customers_merchant_created_idx
  on public.customers (merchant_id, created_at desc);

-- A business takes new customers when it is active, paid (or in its trial),
-- and has an active loyalty program.
create function private.accepts_new_customers(p_merchant public.merchants, p_program_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_program_id is not null
     and p_merchant.status = 'active'
     and p_merchant.paid_until >= (now() at time zone p_merchant.timezone)::date;
$$;

revoke all on function private.accepts_new_customers(public.merchants, uuid) from public;


-- -----------------------------------------------------------------------------
-- 1. Card design for the public page. Same information anyone sees on the
--    card itself, plus "accepting": can new customers join right now?
-- -----------------------------------------------------------------------------
create function public.get_public_card(p_slug text)
returns table (
  name             text,
  slug             text,
  category         text,
  logo_url         text,
  brand_color      text,
  city             text,
  default_locale   text,
  card_title       text,
  stamps_required  smallint,
  reward_text      text,
  accepting        boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.name, m.slug, m.category, m.logo_url, m.brand_color, m.city, m.default_locale,
         p.card_title, p.stamps_required, p.reward_text,
         private.accepts_new_customers(m, p.id)
  from public.merchants m
  left join public.loyalty_programs p on p.merchant_id = m.id and p.active
  where m.slug = lower(btrim(p_slug));
$$;


-- -----------------------------------------------------------------------------
-- 2. Join: creates the customer and their card in one step.
--    result = 'created'        -> card_serial + card_token are filled in
--             'exists'         -> this phone already has a card at this business
--             'not_accepting'  -> business inactive / unpaid / no program
--             'rate_limited'   -> too many sign-ups this minute (flood guard)
--             'not_found'      -> no business with this address
--    For an existing phone we return NOTHING about that card: otherwise anyone
--    who knows a phone number could take over someone else's stamps.
-- -----------------------------------------------------------------------------
create function public.join_program(
  p_slug         text,
  p_name         text,
  p_phone        text,
  p_birth_day    integer default null,
  p_birth_month  integer default null,
  p_locale       text default 'ar',
  p_consent      boolean default false
)
returns table (result text, card_serial text, card_token text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_merchant     public.merchants;
  v_program_id   uuid;
  v_customer_id  uuid;
  v_serial       text;
  v_token        text;
begin
  if p_consent is not true then
    raise exception 'The customer must accept the terms' using errcode = '22023';
  end if;

  if (p_birth_day is null) <> (p_birth_month is null) then
    raise exception 'Birthday needs both day and month' using errcode = '22023';
  end if;
  if p_birth_day is not null then
    begin
      -- 2000 is a leap year, so 29 February is allowed.
      perform make_date(2000, p_birth_month, p_birth_day);
    exception when others then
      raise exception 'Invalid birthday' using errcode = '22023';
    end;
  end if;

  select * into v_merchant from public.merchants where slug = lower(btrim(p_slug));
  if not found then
    return query select 'not_found'::text, null::text, null::text;
    return;
  end if;

  select id into v_program_id
  from public.loyalty_programs
  where merchant_id = v_merchant.id and active;

  if not private.accepts_new_customers(v_merchant, v_program_id) then
    return query select 'not_accepting'::text, null::text, null::text;
    return;
  end if;

  -- Flood guard: at most 20 new customers per business per minute.
  if (select count(*) from public.customers
      where merchant_id = v_merchant.id and created_at > now() - interval '1 minute') >= 20 then
    return query select 'rate_limited'::text, null::text, null::text;
    return;
  end if;

  insert into public.customers (merchant_id, name, phone, birth_day, birth_month, locale, consent_at)
  values (v_merchant.id, btrim(p_name), btrim(p_phone), p_birth_day, p_birth_month, p_locale, now())
  on conflict (merchant_id, phone) do nothing
  returning id into v_customer_id;

  if v_customer_id is null then
    return query select 'exists'::text, null::text, null::text;
    return;
  end if;

  insert into public.passes (merchant_id, customer_id, program_id)
  values (v_merchant.id, v_customer_id, v_program_id)
  returning serial_number, auth_token into v_serial, v_token;

  return query select 'created'::text, v_serial, v_token;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. One card with everything needed to show it and build the wallet pass.
--    Needs BOTH the serial number and the secret token (kept in the customer's
--    browser after joining). Wrong token -> no rows.
-- -----------------------------------------------------------------------------
create function public.get_my_card(p_serial text, p_token text)
returns table (
  serial_number     text,
  stamps            smallint,
  rewards_redeemed  integer,
  last_message      text,
  updated_at        timestamptz,
  customer_name     text,
  customer_locale   text,
  merchant_id       uuid,
  merchant_name     text,
  slug              text,
  category          text,
  logo_url          text,
  brand_color       text,
  city              text,
  merchant_phone    text,
  card_title        text,
  stamps_required   smallint,
  reward_text       text
)
language sql
stable
security definer
set search_path = ''
as $$
  select ps.serial_number, ps.stamps, ps.rewards_redeemed, ps.last_message, ps.updated_at,
         c.name, c.locale,
         m.id, m.name, m.slug, m.category, m.logo_url, m.brand_color, m.city, m.phone,
         p.card_title, p.stamps_required, p.reward_text
  from public.passes ps
  join public.customers c on c.id = ps.customer_id
  join public.merchants m on m.id = ps.merchant_id
  join public.loyalty_programs p on p.id = ps.program_id
  where ps.serial_number = p_serial
    and ps.auth_token = p_token
    and char_length(p_token) >= 32;
$$;


-- Visitors who are not logged in (anon) may call these three, and nothing else.
-- (Schema "usage" only lets them see that the functions exist; it opens no table.)
grant usage on schema public to anon;
revoke all on function public.get_public_card(text) from public;
revoke all on function public.join_program(text, text, text, integer, integer, text, boolean) from public;
revoke all on function public.get_my_card(text, text) from public;
grant execute on function public.get_public_card(text) to anon, authenticated, service_role;
grant execute on function public.join_program(text, text, text, integer, integer, text, boolean)
  to anon, authenticated, service_role;
grant execute on function public.get_my_card(text, text) to anon, authenticated, service_role;
