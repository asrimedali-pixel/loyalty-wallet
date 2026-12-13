-- =============================================================================
-- Phases 5 + 6 checks: dashboard numbers, customer list, super admin, billing.
-- Runs after rls_checks.sql (scripts/check-db.sh), on the same throwaway
-- database. Never run this against your real Supabase project.
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\echo '--- Dashboard and billing (Phases 5 + 6)'

-- Test users
--   O = owner of "Hammam Nour"   S = staff there   X = owner of "Autre Stats"
--   A = platform admin (no business)
insert into auth.users (id, email, email_confirmed_at) values
  ('56000000-0000-0000-0000-000000000001', 'owner56@test', now()),
  ('56000000-0000-0000-0000-000000000002', 'staff56@test.ma', now()),
  ('56000000-0000-0000-0000-000000000003', 'other56@test', now()),
  ('56000000-0000-0000-0000-000000000004', 'admin56@test', now());
insert into public.platform_admins (user_id) values ('56000000-0000-0000-0000-000000000004');

create or replace function pg_temp.as_user(uid text) returns text language sql as $$
  -- Logged in with the email link ("otp"), which proves the email.
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated',
                                                            'amr', json_build_array(json_build_object('method', 'otp')))::text, false);
$$;
create or replace function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Africa/Casablanca')::date;
$$;
-- Noon on a local day, N days ago.
create or replace function pg_temp.days_ago(n integer) returns timestamptz language sql as $$
  select (pg_temp.today() - n + time '12:00') at time zone 'Africa/Casablanca';
$$;

set role authenticated;
select pg_temp.as_user('56000000-0000-0000-0000-000000000001') \gset
select set_config('t.m', public.create_merchant('Hammam Nour', 'hammam-nour', 'beauty_salon', '#0F766E', 'Fès',
                                                'Carte', 5, 'Hammam offert')::text, false) \gset
insert into public.staff_invites (merchant_id, email) values (current_setting('t.m')::uuid, 'staff56@test.ma');
select pg_temp.as_user('56000000-0000-0000-0000-000000000002') \gset
select public.accept_staff_invite() \gset
select pg_temp.as_user('56000000-0000-0000-0000-000000000003') \gset
select set_config('t.x', public.create_merchant('Autre Stats', 'autre-stats', 'other', '#111111', null,
                                                'Carte', 5, 'Cadeau', 'fr', 'yearly')::text, false) \gset
reset role;

-- Customers: Amina (3 visits), Badr (1 visit, 1 reward), Chama (none); Driss at the other business (2 visits).
set role anon;
select set_config('request.jwt.claims', '', false) \gset
select public.join_program('hammam-nour', 'Amina Alaoui', '+212611000561', null, null, 'ar', true) \gset
select public.join_program('hammam-nour', 'Badr', '+212622000562', null, null, 'fr', true) \gset
select public.join_program('hammam-nour', 'شامة', '+212633000563', null, null, 'ar', true) \gset
select public.join_program('autre-stats', 'Driss', '+212644000564', null, null, 'ar', true) \gset
reset role;

select set_config('t.amina', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.phone = '+212611000561' \gset
select set_config('t.badr', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.phone = '+212622000562' \gset
select set_config('t.driss', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.phone = '+212644000564' \gset

-- Chama joined 40 days ago (not "new this month"); the others today.
update public.customers set created_at = pg_temp.days_ago(40) where phone = '+212633000563';

insert into public.visits (merchant_id, pass_id, created_at) values
  (current_setting('t.m')::uuid, current_setting('t.amina')::uuid, pg_temp.days_ago(0)),
  (current_setting('t.m')::uuid, current_setting('t.amina')::uuid, pg_temp.days_ago(0)),
  (current_setting('t.m')::uuid, current_setting('t.amina')::uuid, pg_temp.days_ago(45)),
  (current_setting('t.m')::uuid, current_setting('t.badr')::uuid, pg_temp.days_ago(3)),
  (current_setting('t.x')::uuid, current_setting('t.driss')::uuid, pg_temp.days_ago(0)),
  (current_setting('t.x')::uuid, current_setting('t.driss')::uuid, pg_temp.days_ago(1));
insert into public.reward_redemptions (merchant_id, pass_id, created_at)
values (current_setting('t.m')::uuid, current_setting('t.badr')::uuid, pg_temp.days_ago(0));
update public.passes set rewards_redeemed = 1 where id = current_setting('t.badr')::uuid;


-- -----------------------------------------------------------------------------
-- Dashboard numbers
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('56000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; begin
  select * into r from public.dashboard_stats();
  assert r.customers = 3, format('customers %s', r.customers);
  assert r.new_this_month = 2, format('new this month %s', r.new_this_month);
  assert r.visits_total = 4 and r.visits_30d = 3, format('visits %s / %s', r.visits_total, r.visits_30d);
  assert r.visitors = 2 and r.returning_customers = 1, format('returning %s / %s', r.returning_customers, r.visitors);
  assert r.rewards_total = 1 and r.rewards_this_month = 1, format('rewards %s', r);
  assert r.average_ticket_mad is null;
  raise notice 'PASS  owner sees customers, new this month, visits, returning customers and rewards';
end $$;

do $$ declare days integer; total integer; today_visits integer; begin
  select count(*), sum(visits) into days, total from public.visits_per_day(30);
  assert days = 30 and total = 3, format('%s days, %s visits', days, total);
  select visits into today_visits from public.visits_per_day(30) where day = pg_temp.today();
  assert today_visits = 2, format('today %s', today_visits);
  assert (select min(day) from public.visits_per_day(30)) = pg_temp.today() - 29;
  assert (select visits from public.visits_per_day(30) where day = pg_temp.today() - 3) = 1;
  raise notice 'PASS  visits per day: 30 days, empty days included, counted on Morocco days';
end $$;

do $$ begin
  begin
    perform public.visits_per_day(500);
    raise exception 'FAIL  visits_per_day accepted 500 days';
  exception when sqlstate '22023' then null;
  end;
  raise notice 'PASS  visits per day refuses silly ranges';
end $$;

-- The average ticket: the owner sets it; it does not make wallet cards "changed".
do $$ declare before timestamptz; begin
  select updated_at into before from public.merchants where id = current_setting('t.m')::uuid;
  update public.merchants set average_ticket_mad = 45.5 where id = current_setting('t.m')::uuid;
  assert (select average_ticket_mad from public.merchants where id = current_setting('t.m')::uuid) = 45.5;
  assert (select updated_at from public.merchants where id = current_setting('t.m')::uuid) = before,
    'average ticket must not change the card version';
  assert (select average_ticket_mad from public.dashboard_stats()) = 45.5;
  update public.merchants set city = 'Meknès' where id = current_setting('t.m')::uuid;
  assert (select updated_at from public.merchants where id = current_setting('t.m')::uuid) > before,
    'a change shown on the card still moves updated_at';
  raise notice 'PASS  owner saves the average ticket (cards are not re-sent for it)';
end $$;

do $$ begin
  begin
    update public.merchants set average_ticket_mad = -1 where id = current_setting('t.m')::uuid;
    raise exception 'FAIL  negative average ticket accepted';
  exception when check_violation then null;
  end;
  raise notice 'PASS  the average ticket cannot be negative';
end $$;

-- -----------------------------------------------------------------------------
-- Customer list
-- -----------------------------------------------------------------------------
do $$ declare r record; begin
  assert (select count(*) from public.customer_list()) = 3;
  assert (select max(total) from public.customer_list(null, 2, 0)) = 3, 'total counts all pages';
  assert (select count(*) from public.customer_list(null, 2, 2)) = 1, 'second page';
  select * into r from public.customer_list() limit 1;
  assert r.name = 'Amina Alaoui' and r.visits = 3 and r.last_visit_at is not null,
    format('most recent first: %s', r);
  select * into r from public.customer_list() where name = 'شامة';
  assert r.visits = 0 and r.last_visit_at is null;
  select * into r from public.customer_list() where name = 'Badr';
  assert r.visits = 1 and r.rewards = 1;
  raise notice 'PASS  owner lists customers with visits and last visit, page by page';
end $$;

do $$ begin
  assert (select array_agg(name) from public.customer_list('alaoui')) = array['Amina Alaoui'];
  assert (select array_agg(name) from public.customer_list('AMI')) = array['Amina Alaoui'];
  assert (select array_agg(name) from public.customer_list('شام')) = array['شامة'];
  assert (select array_agg(name) from public.customer_list('0622')) = array['Badr'];
  assert (select array_agg(name) from public.customer_list('+212 622 000')) = array['Badr'];
  assert (select array_agg(name) from public.customer_list('٠٦٣٣')) = array['شامة'], 'Arabic digits';
  assert (select count(*) from public.customer_list('0644')) = 0, 'never another business''s customer';
  assert (select count(*) from public.customer_list('%')) = 0, '% is not a wildcard';
  raise notice 'PASS  search by name (any case, Arabic too) or phone (06.., +212.., Arabic digits)';
end $$;

-- Staff and other businesses get nothing
select pg_temp.as_user('56000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert (select count(*) from public.dashboard_stats()) = 0, 'staff: no stats';
  assert (select count(*) from public.visits_per_day(30)) = 0, 'staff: no chart';
  assert (select count(*) from public.customer_list()) = 0, 'staff: no customer list';
  raise notice 'PASS  staff see no statistics and no customer list';
end $$;

select pg_temp.as_user('56000000-0000-0000-0000-000000000003') \gset
do $$ declare r record; begin
  select * into r from public.dashboard_stats();
  assert r.customers = 1 and r.visits_total = 2 and r.returning_customers = 1, format('%s', r);
  assert (select array_agg(name) from public.customer_list()) = array['Driss'];
  raise notice 'PASS  each owner only counts their own business';
end $$;

-- -----------------------------------------------------------------------------
-- Super admin
-- -----------------------------------------------------------------------------
-- Owners and staff are refused
do $$ declare uid text; begin
  foreach uid in array array['56000000-0000-0000-0000-000000000001', '56000000-0000-0000-0000-000000000002'] loop
    perform pg_temp.as_user(uid);
    begin
      perform public.admin_merchants();
      raise exception 'FAIL  % listed businesses', uid;
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.admin_set_status(current_setting('t.x')::uuid, 'suspended');
      raise exception 'FAIL  % suspended a business', uid;
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.admin_record_payment(current_setting('t.m')::uuid, 100, pg_temp.today(), pg_temp.today() + 365,
                                          'cash', 'yearly', gen_random_uuid());
      raise exception 'FAIL  % recorded a payment', uid;
    exception when insufficient_privilege then null;
    end;
  end loop;
  assert (select paid_until from public.merchants where id = current_setting('t.m')::uuid) = current_date + 7;
  raise notice 'PASS  owners and staff cannot use the admin functions';
end $$;

reset role;
set role anon;
do $$ begin
  begin
    perform public.admin_merchants();
    raise exception 'FAIL  a visitor listed businesses';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  visitors cannot use the admin functions';
end $$;
reset role;

set role authenticated;
select pg_temp.as_user('56000000-0000-0000-0000-000000000004') \gset
do $$ declare r record; begin
  select * into r from public.admin_merchants() where slug = 'hammam-nour';
  assert r.owner_email = 'owner56@test' and r.customers = 3 and r.plan = 'monthly' and r.status = 'active', format('%s', r);
  assert r.is_active and r.in_trial and r.paid_until = current_date + 7 and r.visits_30d = 3
     and r.last_payment_on is null, format('%s', r);
  select * into r from public.admin_merchants('autre-stats');
  assert r.plan = 'yearly' and r.in_trial and r.paid_until = current_date + 7, 'offer chosen at onboarding';
  assert (select count(*) from public.admin_merchants('owner56')) = 1, 'search by owner email';
  assert (select count(*) from public.admin_merchants('autre-stats')) = 1, 'search by address';
  assert (select count(*) from public.admin_merchants() where slug in ('hammam-nour', 'autre-stats')) = 2;
  raise notice 'PASS  admin lists every business with owner, chosen offer, trial, status, paid-until and customers';
end $$;

do $$ begin
  assert public.admin_set_status(current_setting('t.x')::uuid, 'suspended') = 'autre-stats';
  assert (select status from public.merchants where id = current_setting('t.x')::uuid) = 'suspended';
  assert not (select is_active from public.admin_merchants('autre-stats'));
  assert (select slug from public.admin_merchants() limit 1) <> 'hammam-nour', 'blocked businesses come first';
  assert public.admin_set_status(gen_random_uuid(), 'active') is null;
  raise notice 'PASS  admin suspends a business';
end $$;

-- Suspended: the business can't stamp or take new customers, but cards still open.
reset role;
select set_config('t.driss_serial', serial_number, false), set_config('t.driss_token', auth_token, false)
from public.passes where id = current_setting('t.driss')::uuid \gset
set role authenticated;
select pg_temp.as_user('56000000-0000-0000-0000-000000000003') \gset
do $$ declare r record; begin
  select * into r from public.add_stamps(current_setting('t.driss')::uuid, 1, gen_random_uuid());
  assert r.result = 'not_active', format('stamp while suspended: %s', r.result);
  raise notice 'PASS  a suspended business cannot add stamps';
end $$;
reset role;
set role anon;
do $$ declare r record; begin
  select * into r from public.join_program('autre-stats', 'Nouveau', '+212655000565', null, null, 'ar', true);
  assert r.result = 'not_accepting', r.result;
  select * into r from public.get_my_card(current_setting('t.driss_serial'), current_setting('t.driss_token'));
  assert r.customer_name = 'Driss', 'customer card still works';
  raise notice 'PASS  while suspended, customers still open their card (no new sign-ups)';
end $$;
reset role;

set role authenticated;
select pg_temp.as_user('56000000-0000-0000-0000-000000000004') \gset
do $$ begin
  assert public.admin_set_status(current_setting('t.x')::uuid, 'active') = 'autre-stats';
  assert (select is_active from public.admin_merchants('autre-stats'));
  raise notice 'PASS  admin activates a business again';
end $$;

-- Payments
select set_config('t.req', gen_random_uuid()::text, false) \gset
do $$ declare r record; p record; before timestamptz; begin
  select updated_at into before from public.merchants where id = current_setting('t.m')::uuid;
  select * into r from public.admin_record_payment(current_setting('t.m')::uuid, 199, pg_temp.today(),
                                                   pg_temp.today() + 45, 'bank_transfer', null,
                                                   current_setting('t.req')::uuid, ' VIR-123 ', '  ');
  assert r.result = 'recorded' and r.paid_until = pg_temp.today() + 45 and r.slug = 'hammam-nour', format('%s', r);
  select * into p from public.payments where id = r.payment_id;
  assert p.amount_mad = 199 and p.method = 'bank_transfer' and p.paid_on = pg_temp.today()
     and p.reference = 'VIR-123' and p.note is null and p.plan = 'monthly'
     and p.recorded_by = '56000000-0000-0000-0000-000000000004', format('%s', p);
  assert p.period_start = current_date + 8 and p.period_end = pg_temp.today() + 45, 'period continues the old one';
  assert (select paid_until from public.merchants where id = current_setting('t.m')::uuid) = pg_temp.today() + 45;
  assert (select plan from public.merchants where id = current_setting('t.m')::uuid) = 'monthly', 'keeps its offer';
  assert not (select in_trial from public.admin_merchants('hammam-nour')), 'a paying business leaves the trial';
  assert (select updated_at from public.merchants where id = current_setting('t.m')::uuid) = before,
    'billing changes do not re-send the wallet cards';
  raise notice 'PASS  admin records a payment: new paid-until date, the business leaves its trial, history kept';
end $$;

do $$ declare r record; begin
  select * into r from public.admin_record_payment(current_setting('t.m')::uuid, 199, pg_temp.today(),
                                                   pg_temp.today() + 45, 'bank_transfer', null,
                                                   current_setting('t.req')::uuid);
  assert r.result = 'duplicate', r.result;
  assert (select count(*) from public.payments where merchant_id = current_setting('t.m')::uuid) = 1;
  raise notice 'PASS  a double click records the payment only once';
end $$;

do $$ declare r record; begin
  select * into r from public.admin_record_payment(current_setting('t.m')::uuid, 900, pg_temp.today(),
                                                   pg_temp.today() + 400, 'cash', 'yearly', gen_random_uuid());
  assert r.result = 'recorded';
  assert (select plan from public.merchants where id = current_setting('t.m')::uuid) = 'yearly';
  select * into r from public.admin_merchants('hammam-nour');
  assert r.last_payment_amount = 900 and r.last_payment_on = pg_temp.today() and r.plan = 'yearly', format('%s', r);
  select * into r from public.admin_record_payment(gen_random_uuid(), 1, pg_temp.today(), pg_temp.today() + 1,
                                                   'cash', null, gen_random_uuid());
  assert r.result = 'not_found';
  raise notice 'PASS  admin changes the plan with a payment; unknown business is refused';
end $$;

do $$ declare bad record; n integer := 0; begin
  for bad in
    select * from (values
      (-5::numeric, pg_temp.today(), pg_temp.today() + 30, 'cash'::public.payment_method, null::public.plan_code),
      (100, pg_temp.today(), pg_temp.today() - 1, 'cash', null),
      (100, pg_temp.today() + 10, pg_temp.today() + 40, 'cash', null),
      (100, pg_temp.today(), pg_temp.today() + 5000, 'cash', null),
      (100, pg_temp.today(), pg_temp.today() + 30, 'online', null)
    ) as t(amount, paid_on, paid_until, method, plan)
  loop
    begin
      perform public.admin_record_payment(current_setting('t.m')::uuid, bad.amount, bad.paid_on, bad.paid_until,
                                          bad.method, bad.plan, gen_random_uuid());
      raise exception 'FAIL  accepted %', bad;
    exception when sqlstate '22023' then n := n + 1;
    end;
  end loop;
  assert n = 5;
  begin
    perform public.admin_record_payment(current_setting('t.m')::uuid, 100, pg_temp.today(), pg_temp.today() + 30,
                                        'cash', 'trial', gen_random_uuid());
    raise exception 'FAIL  accepted the old "trial" plan';
  exception when invalid_text_representation then null;
  end;
  raise notice 'PASS  wrong amounts, dates, "online" and old plan names are refused';
end $$;

-- Expired: paid-until in the past blocks the business; a payment unblocks it.
reset role;
update public.merchants set paid_until = current_date - 1 where id = current_setting('t.x')::uuid;
set role authenticated;
do $$ declare r record; begin
  assert not (select is_active from public.admin_merchants('autre-stats'));
  select * into r from public.admin_record_payment(current_setting('t.x')::uuid, 150, pg_temp.today(),
                                                   pg_temp.today() + 30, 'cash', 'monthly', gen_random_uuid());
  select * into r from public.payments where id = r.payment_id;
  assert r.period_start = pg_temp.today(), 'a late payment starts on the payment day';
  assert (select is_active from public.admin_merchants('autre-stats'));
  raise notice 'PASS  an expired business is blocked until a payment moves its paid-until date';
end $$;

-- The owner sees their own payments (read-only), not other businesses'.
select pg_temp.as_user('56000000-0000-0000-0000-000000000001') \gset
do $$ begin
  assert (select count(*) from public.payments) = 2, 'owner sees their 2 payments';
  begin
    insert into public.payments (merchant_id, amount_mad, method, period_start, period_end)
    values (current_setting('t.m')::uuid, 1, 'cash', current_date, current_date + 3650);
    raise exception 'FAIL  owner recorded a payment';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  owners see their payments but cannot add one';
end $$;
reset role;

-- An online provider's transaction is recorded only once (for later, e.g. CMI).
-- (It will run with the server's key: nobody logged in.)
select set_config('request.jwt.claims', '', false) \gset
do $$ begin
  perform private.apply_payment(current_setting('t.m')::uuid, 99, pg_temp.today(), pg_temp.today() + 430,
                                'online', null, 'cmi', 'TX-1', null, null, null);
  begin
    perform private.apply_payment(current_setting('t.m')::uuid, 99, pg_temp.today(), pg_temp.today() + 460,
                                  'online', null, 'cmi', 'TX-1', null, null, null);
    raise exception 'FAIL  same online transaction recorded twice';
  exception when unique_violation then null;
  end;
  assert (select paid_until from public.merchants where id = current_setting('t.m')::uuid) = pg_temp.today() + 430;
  raise notice 'PASS  billing core is ready for online payment (one record per transaction)';
end $$;

\echo 'ALL PHASE 5-6 CHECKS PASSED'
