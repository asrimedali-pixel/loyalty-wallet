-- =============================================================================
-- OFFERS AND FREE TRIAL: monthly / yearly offers, 7-day free trial
--
--   merchants.plan   the offer the business chose: 'monthly' or 'yearly'.
--                    Chosen during onboarding (default 'monthly'). A business
--                    is "in its free trial" until its first payment.
--   Free trial       new businesses get 7 days (was 14). Existing businesses
--                    keep their paid-until date: nothing about it changes.
--   create_merchant  also takes the chosen offer (p_plan).
--   admin            admin_merchants() also says whether a business is still
--                    in its trial (no payment yet). A payment uses the chosen
--                    offer when none is given; a payment for the other offer
--                    switches the business to it. Payment stays manual.
--
-- Old plan names: 'trial', 'starter' and 'pro' all become 'monthly' (they were
-- all monthly). Prices are NOT in the database: see src/config/pricing.ts.
--
-- Run this in the Supabase SQL Editor AFTER the five earlier files, BEFORE you
-- put the new website version online.
-- =============================================================================


-- =============================================================================
-- 1. NEW OFFER LIST (plan_code: 'monthly', 'yearly')
--    The functions that use the old list are removed here and created again
--    below, with the same names.
-- =============================================================================

drop function public.admin_record_payment(uuid, numeric, date, date, public.payment_method,
                                          public.plan_code, uuid, text, text);
drop function public.admin_merchants(text);
drop function private.apply_payment(uuid, numeric, date, date, public.payment_method, public.plan_code,
                                    text, text, text, uuid, uuid);
drop function public.create_merchant(text, text, text, text, text, text, integer, text, text);

alter table public.merchants alter column plan drop default;
alter table public.merchants alter column plan type text using plan::text;
alter table public.payments alter column plan type text using plan::text;

drop type public.plan_code;
create type public.plan_code as enum ('monthly', 'yearly');

alter table public.merchants
  alter column plan type public.plan_code using 'monthly'::public.plan_code,
  alter column plan set default 'monthly';

alter table public.payments
  alter column plan type public.plan_code
  using (case when plan is not null then 'monthly' end)::public.plan_code;


-- =============================================================================
-- 2. FREE TRIAL: 7 days for new businesses
--    (Only the default for NEW rows changes; existing paid-until dates stay.)
-- =============================================================================

alter table public.merchants alter column paid_until set default (current_date + 7);


-- =============================================================================
-- 3. ONBOARDING: create a business + owner + loyalty program in one step,
--    with the offer the owner chose. The caller cannot choose status or
--    paid_until; the defaults (7-day trial) apply.
-- =============================================================================

create function public.create_merchant(
  p_name             text,
  p_slug             text,
  p_category         text,
  p_brand_color      text,
  p_city             text,
  p_card_title       text,
  p_stamps_required  integer,
  p_reward_text      text,
  p_default_locale   text default 'ar',
  p_plan             public.plan_code default 'monthly'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id      uuid := (select auth.uid());
  v_merchant_id  uuid;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = '28000';
  end if;

  if exists (select 1 from public.merchant_users where user_id = v_user_id) then
    raise exception 'This account already belongs to a business' using errcode = 'P0001';
  end if;

  insert into public.merchants (name, slug, category, brand_color, city, default_locale, plan)
  values (btrim(p_name), lower(btrim(p_slug)), p_category, p_brand_color, nullif(btrim(p_city), ''), p_default_locale,
          coalesce(p_plan, 'monthly'))
  returning id into v_merchant_id;

  insert into public.merchant_users (merchant_id, user_id, role)
  values (v_merchant_id, v_user_id, 'owner');

  insert into public.loyalty_programs (merchant_id, card_title, stamps_required, reward_text)
  values (v_merchant_id, btrim(p_card_title), p_stamps_required, btrim(p_reward_text));

  return v_merchant_id;
end;
$$;


-- =============================================================================
-- 4. BILLING CORE (same as Phase 6, with the new offer list)
--    Records a payment and moves the business's paid-until date, in one step.
-- =============================================================================

create function private.apply_payment(
  p_merchant_id  uuid,
  p_amount       numeric,
  p_paid_on      date,
  p_paid_until   date,
  p_method       public.payment_method,
  p_plan         public.plan_code,
  p_provider     text,
  p_reference    text,
  p_note         text,
  p_recorded_by  uuid,
  p_request_id   uuid
)
returns public.payments
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_merchant  public.merchants;
  v_payment   public.payments;
  v_today     date;
  v_plan      public.plan_code;
begin
  select * into v_merchant from public.merchants m where m.id = p_merchant_id for update;
  if not found then
    raise exception 'Business not found' using errcode = 'P0002';
  end if;
  v_today := (now() at time zone v_merchant.timezone)::date;

  if p_amount is null or p_amount < 0 or p_amount > 1000000 then
    raise exception 'Invalid amount' using errcode = '22023';
  end if;
  if p_paid_on is null or p_paid_on > v_today + 1 or p_paid_on < v_today - 366 then
    raise exception 'Invalid payment date' using errcode = '22023';
  end if;
  if p_paid_until is null or p_paid_until < p_paid_on or p_paid_until > v_today + 3 * 366 then
    raise exception 'Invalid paid-until date' using errcode = '22023';
  end if;

  -- The offer this payment is for: the business's chosen offer unless another
  -- one is given (then the business switches to it).
  v_plan := coalesce(p_plan, v_merchant.plan);

  insert into public.payments (merchant_id, amount_mad, method, period_start, period_end, paid_on, plan,
                               provider, reference, note, recorded_by, request_id)
  values (v_merchant.id, round(p_amount, 2), p_method,
          -- The period this payment covers: from the day after the old date
          -- (or from the payment day, if it had already ended) to the new date.
          least(p_paid_until, greatest(p_paid_on, v_merchant.paid_until + 1)), p_paid_until,
          p_paid_on, v_plan, nullif(btrim(p_provider), ''), nullif(btrim(p_reference), ''),
          nullif(btrim(p_note), ''), p_recorded_by, p_request_id)
  returning * into v_payment;

  update public.merchants m
  set paid_until = p_paid_until, plan = v_plan
  where m.id = v_merchant.id;

  return v_payment;
end;
$$;


-- =============================================================================
-- 5. SUPER ADMIN (same as Phase 6, plus "in_trial")
-- =============================================================================

-- Every business, the most urgent first (ended or ending soon).
--   p_search: part of the name, address (slug), city or owner's email.
--   in_trial: no payment recorded yet (still on the free trial).
create function public.admin_merchants(p_search text default null)
returns table (
  id                   uuid,
  name                 text,
  slug                 text,
  city                 text,
  plan                 public.plan_code,
  status               public.merchant_status,
  paid_until           date,
  today                date,
  is_active            boolean,
  in_trial             boolean,
  created_at           timestamptz,
  owner_email          text,
  customers            integer,
  visits_30d           integer,
  last_payment_on      date,
  last_payment_amount  numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_text  text := lower(btrim(coalesce(p_search, '')));
begin
  perform private.require_platform_admin();

  return query
  select m.id, m.name, m.slug, m.city, m.plan, m.status, m.paid_until,
         (now() at time zone m.timezone)::date,
         private.is_active(m),
         last_payment.paid_on is null,
         m.created_at,
         owner.email::text,
         (select count(*)::integer from public.customers c where c.merchant_id = m.id),
         (select count(*)::integer from public.visits v
          where v.merchant_id = m.id and v.created_at >= now() - interval '30 days'),
         last_payment.paid_on,
         last_payment.amount_mad
  from public.merchants m
  left join lateral (
    select u.email
    from public.merchant_users mu
    join auth.users u on u.id = mu.user_id
    where mu.merchant_id = m.id and mu.role = 'owner'
    order by mu.created_at
    limit 1
  ) owner on true
  left join lateral (
    select coalesce(p.paid_on, p.created_at::date) as paid_on, p.amount_mad
    from public.payments p
    where p.merchant_id = m.id
    order by p.created_at desc
    limit 1
  ) last_payment on true
  where v_text = ''
     or strpos(lower(m.name), v_text) > 0
     or strpos(m.slug, v_text) > 0
     or strpos(lower(coalesce(m.city, '')), v_text) > 0
     or strpos(lower(coalesce(owner.email, '')), v_text) > 0
  order by private.is_active(m), m.paid_until, m.name;
end;
$$;

-- Records a payment received by hand (cash or bank transfer) and sets the
-- new paid-until date. A second click with the same request id does nothing.
--   result = 'recorded' | 'duplicate' | 'not_found'
create function public.admin_record_payment(
  p_merchant_id  uuid,
  p_amount       numeric,
  p_paid_on      date,
  p_paid_until   date,
  p_method       public.payment_method,
  p_plan         public.plan_code,
  p_request_id   uuid,
  p_reference    text default null,
  p_note         text default null
)
returns table (result text, payment_id uuid, paid_until date, slug text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_payment  public.payments;
  v_slug     text;
begin
  perform private.require_platform_admin();
  if p_request_id is null then
    raise exception 'Missing request id' using errcode = '22023';
  end if;
  if p_method is null or p_method = 'online' then
    raise exception 'Online payments are recorded by the payment provider' using errcode = '22023';
  end if;

  select * into v_payment from public.payments p where p.request_id = p_request_id;
  if found then
    select m.slug into v_slug from public.merchants m where m.id = v_payment.merchant_id;
    return query select 'duplicate'::text, v_payment.id, v_payment.period_end, v_slug;
    return;
  end if;

  select m.slug into v_slug from public.merchants m where m.id = p_merchant_id;
  if v_slug is null then
    return query select 'not_found'::text, null::uuid, null::date, null::text;
    return;
  end if;

  v_payment := private.apply_payment(p_merchant_id, p_amount, p_paid_on, p_paid_until, p_method, p_plan,
                                     null, p_reference, p_note, (select auth.uid()), p_request_id);
  return query select 'recorded'::text, v_payment.id, v_payment.period_end, v_slug;
end;
$$;


-- =============================================================================
-- 6. WHO MAY CALL WHAT (same rules as before)
-- =============================================================================

revoke all on function public.create_merchant(text, text, text, text, text, text, integer, text, text,
                                              public.plan_code) from public, anon;
grant execute on function public.create_merchant(text, text, text, text, text, text, integer, text, text,
                                                 public.plan_code) to authenticated;

revoke all on function private.apply_payment(uuid, numeric, date, date, public.payment_method, public.plan_code,
                                             text, text, text, uuid, uuid) from public;
-- (No grant: only the functions below use it, with the database owner's rights.)

revoke all on function public.admin_merchants(text) from public, anon;
revoke all on function public.admin_record_payment(uuid, numeric, date, date, public.payment_method,
                                                   public.plan_code, uuid, text, text) from public, anon;
grant execute on function public.admin_merchants(text) to authenticated;
grant execute on function public.admin_record_payment(uuid, numeric, date, date, public.payment_method,
                                                      public.plan_code, uuid, text, text) to authenticated;
