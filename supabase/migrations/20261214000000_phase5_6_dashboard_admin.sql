-- =============================================================================
-- PHASES 5 + 6: dashboard statistics, customer list, super admin and billing
--
--   Dashboard (owner)   dashboard_stats(), visits_per_day(), customer_list()
--   Super admin         admin_merchants(), admin_set_status(),
--                       admin_record_payment()
--   Billing             private.apply_payment(): the ONE place that records a
--                       payment and moves "paid until". The admin uses it now;
--                       an online payment provider (e.g. CMI) will use it later.
--
-- The merchant dashboard is blocked (by the website) when the business is
-- suspended or its paid-until date has passed. The database already refuses
-- stamps, offers and new customers then (private.is_active, Phase 3), while
-- customers keep their cards.
--
-- Run this in the Supabase SQL Editor AFTER the four earlier files.
-- It only adds things; it changes no existing data.
-- =============================================================================


-- =============================================================================
-- 1. TABLE CHANGES
-- =============================================================================

-- payments ------------------------------------------------------------------------
alter table public.payments
  -- The day the money was received (created_at is when it was typed in).
  add column paid_on date,
  -- The plan this payment is for.
  add column plan public.plan_code,
  -- Random id sent by the admin's form: a double click records only once.
  add column request_id uuid unique;

alter table public.payments
  add constraint payments_amount_max check (amount_mad <= 1000000),
  add constraint payments_text_length check (
    char_length(reference) <= 100 and char_length(note) <= 300 and char_length(provider) <= 30
  );

-- An online provider (later) sends the same payment again when it retries:
-- its transaction id must only be recorded once.
create unique index payments_provider_reference_idx
  on public.payments (provider, reference)
  where provider is not null and reference is not null;

-- merchants -------------------------------------------------------------------------
-- Wallet cards count as "changed" when merchants.updated_at moves (Phase 3,
-- private.card_version). Billing columns and the average ticket are not on the
-- card, so changing only those keeps updated_at as it was: no pointless
-- card downloads on customers' phones.
create function private.merchants_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_not_on_card constant text[] := array['average_ticket_mad', 'plan', 'status', 'paid_until', 'updated_at'];
begin
  if (to_jsonb(new) - v_not_on_card) = (to_jsonb(old) - v_not_on_card) then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger set_updated_at on public.merchants;
create trigger set_updated_at before update on public.merchants
  for each row execute function private.merchants_set_updated_at();

-- The average ticket (Phase 5 "extra revenue" card) stays reasonable.
alter table public.merchants
  add constraint merchants_average_ticket_max check (average_ticket_mad <= 100000);

-- Faster "new customers this month" and the customer list.
create index if not exists customers_merchant_created_idx on public.customers (merchant_id, created_at desc);
create index if not exists passes_customer_idx on public.passes (customer_id);


-- =============================================================================
-- 2. DASHBOARD (owner only; staff and other businesses get nothing)
-- =============================================================================

-- The numbers at the top of the dashboard.
--   visitors            customers who came at least once
--   returning_customers customers who came at least twice
--   visits_30d          visits in the last 30 days (today included)
create function public.dashboard_stats()
returns table (
  customers            integer,
  new_this_month       integer,
  visits_total         integer,
  visits_30d           integer,
  visitors             integer,
  returning_customers  integer,
  rewards_total        integer,
  rewards_this_month   integer,
  average_ticket_mad   numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_merchant     public.merchants := private.my_owned_merchant();
  v_today        date;
  v_month_start  timestamptz;
  v_30d_start    timestamptz;
begin
  if v_merchant.id is null then
    return;
  end if;
  v_today := (now() at time zone v_merchant.timezone)::date;
  v_month_start := date_trunc('month', v_today::timestamp) at time zone v_merchant.timezone;
  v_30d_start := (v_today - 29)::timestamp at time zone v_merchant.timezone;

  return query
  with per_customer as (
    select ps.customer_id, count(v.id) as visits
    from public.passes ps
    join public.visits v on v.pass_id = ps.id
    where ps.merchant_id = v_merchant.id
    group by ps.customer_id
  )
  select
    (select count(*)::integer from public.customers c where c.merchant_id = v_merchant.id),
    (select count(*)::integer from public.customers c
     where c.merchant_id = v_merchant.id and c.created_at >= v_month_start),
    (select count(*)::integer from public.visits v where v.merchant_id = v_merchant.id),
    (select count(*)::integer from public.visits v
     where v.merchant_id = v_merchant.id and v.created_at >= v_30d_start),
    (select count(*)::integer from per_customer),
    (select count(*)::integer from per_customer where per_customer.visits >= 2),
    (select count(*)::integer from public.reward_redemptions r where r.merchant_id = v_merchant.id),
    (select count(*)::integer from public.reward_redemptions r
     where r.merchant_id = v_merchant.id and r.created_at >= v_month_start),
    v_merchant.average_ticket_mad;
end;
$$;

-- Visits per day for the bar chart: one row per day, oldest first, days
-- without visits included (0). Days are the business's local days.
create function public.visits_per_day(p_days integer default 30)
returns table (day date, visits integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_merchant  public.merchants := private.my_owned_merchant();
  v_today     date;
begin
  if v_merchant.id is null then
    return;
  end if;
  if p_days is null or p_days not between 1 and 90 then
    raise exception 'Days must be between 1 and 90' using errcode = '22023';
  end if;
  v_today := (now() at time zone v_merchant.timezone)::date;

  return query
  select days.d, coalesce(counts.n, 0)::integer
  from (select v_today - i as d from generate_series(0, p_days - 1) as i) days
  left join (
    select (v.created_at at time zone v_merchant.timezone)::date as local_day, count(*) as n
    from public.visits v
    where v.merchant_id = v_merchant.id
      and v.created_at >= (v_today - (p_days - 1))::timestamp at time zone v_merchant.timezone
    group by 1
  ) counts on counts.local_day = days.d
  order by 1;
end;
$$;

-- The customer list, with search by name or phone number.
--   p_search: part of a name ("ami"), or digits of a phone number in any
--             form: "0612", "+212 612", "٠٦١٢" (Arabic digits) all work.
--   Most recently seen customers first. total = matches across all pages.
create function public.customer_list(p_search text default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  customer_id    uuid,
  name           text,
  phone          text,
  joined_at      timestamptz,
  visits         integer,
  last_visit_at  timestamptz,
  stamps         integer,
  rewards        integer,
  total          integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_merchant  public.merchants := private.my_owned_merchant();
  v_text      text := lower(btrim(coalesce(p_search, '')));
  v_digits    text;
begin
  if v_merchant.id is null then
    return;
  end if;
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if char_length(v_text) > 80 then
    v_text := left(v_text, 80);
  end if;

  -- Phone digits as stored (+2126...): drop 00 / 212 / the leading 0.
  v_digits := regexp_replace(translate(v_text, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g');
  v_digits := regexp_replace(v_digits, '^(00)?(212)?0?', '');
  if char_length(v_digits) < 3 then
    v_digits := null;
  end if;

  return query
  with matches as (
    select c.id, c.name, c.phone, c.created_at
    from public.customers c
    where c.merchant_id = v_merchant.id
      and (v_text = ''
           or strpos(lower(c.name), v_text) > 0
           or (v_digits is not null and strpos(c.phone, v_digits) > 0))
  )
  select m.id, m.name, m.phone, m.created_at,
         coalesce(v.visits, 0)::integer, v.last_visit_at,
         coalesce(p.stamps, 0)::integer, coalesce(p.rewards, 0)::integer,
         (count(*) over ())::integer
  from matches m
  left join lateral (
    select count(*) as visits, max(vi.created_at) as last_visit_at
    from public.passes ps
    join public.visits vi on vi.pass_id = ps.id
    where ps.customer_id = m.id
  ) v on true
  left join lateral (
    select sum(ps.stamps) as stamps, sum(ps.rewards_redeemed) as rewards
    from public.passes ps
    where ps.customer_id = m.id
  ) p on true
  order by coalesce(v.last_visit_at, m.created_at) desc, m.id
  limit p_limit offset p_offset;
end;
$$;


-- =============================================================================
-- 3. BILLING CORE
--    Records a payment and moves the business's paid-until date, in one step.
--    Today: called by admin_record_payment() (cash, bank transfer).
--    Later: an online payment (e.g. CMI) calls it from the website's payment
--    callback, with p_method = 'online', p_provider = 'cmi' and the
--    provider's transaction id as p_reference (recorded only once).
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
  if p_plan = 'trial' then
    raise exception 'A payment is not for the trial' using errcode = '22023';
  end if;

  -- Keep the plan, except that a paying business leaves the trial.
  v_plan := coalesce(p_plan, nullif(v_merchant.plan, 'trial'), 'starter');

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
-- 4. SUPER ADMIN (only accounts listed in platform_admins)
-- =============================================================================

create function private.require_platform_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Only the platform admin can do this' using errcode = '42501';
  end if;
end;
$$;

-- Every business, the most urgent first (ended or ending soon).
--   p_search: part of the name, address (slug), city or owner's email.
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

-- Activate or suspend a business. Returns its address (slug), or null if
-- there is no such business.
create function public.admin_set_status(p_merchant_id uuid, p_status public.merchant_status)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_slug  text;
begin
  perform private.require_platform_admin();
  if p_status is null then
    raise exception 'Missing status' using errcode = '22023';
  end if;
  update public.merchants m set status = p_status where m.id = p_merchant_id
  returning m.slug into v_slug;
  return v_slug;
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
-- 5. WHO MAY CALL WHAT
-- =============================================================================

revoke all on function private.merchants_set_updated_at() from public;
revoke all on function private.apply_payment(uuid, numeric, date, date, public.payment_method, public.plan_code,
                                             text, text, text, uuid, uuid) from public;
revoke all on function private.require_platform_admin() from public;
-- (No grants on these: only the functions below use them, with the database
-- owner's rights. A future online-payment function will do the same.)

revoke all on function public.dashboard_stats() from public, anon;
revoke all on function public.visits_per_day(integer) from public, anon;
revoke all on function public.customer_list(text, integer, integer) from public, anon;
revoke all on function public.admin_merchants(text) from public, anon;
revoke all on function public.admin_set_status(uuid, public.merchant_status) from public, anon;
revoke all on function public.admin_record_payment(uuid, numeric, date, date, public.payment_method,
                                                   public.plan_code, uuid, text, text) from public, anon;

-- Logged-in users; each function checks who is asking.
grant execute on function public.dashboard_stats() to authenticated, service_role;
grant execute on function public.visits_per_day(integer) to authenticated, service_role;
grant execute on function public.customer_list(text, integer, integer) to authenticated, service_role;
grant execute on function public.admin_merchants(text) to authenticated;
grant execute on function public.admin_set_status(uuid, public.merchant_status) to authenticated;
grant execute on function public.admin_record_payment(uuid, numeric, date, date, public.payment_method,
                                                      public.plan_code, uuid, text, text) to authenticated;
