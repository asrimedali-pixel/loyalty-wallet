-- =============================================================================
-- Database access checks (Row Level Security).
-- Run against an EMPTY throwaway Postgres with: scripts/check-db.sh <database-url>
-- Never run this against your real Supabase project: it creates test users.
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

-- ---------------------------------------------------------------------------
-- Test users
--   A = owner of "Salon Yasmine"     B = owner of "Café Atlas"
--   S = staff at Salon Yasmine       X = platform admin
--   N = logged in, no business
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test'),
  ('55555555-5555-5555-5555-555555555555', 's@test'),
  ('99999999-9999-9999-9999-999999999999', 'x@test'),
  ('00000000-0000-0000-0000-00000000000e', 'n@test');
insert into public.platform_admins (user_id) values ('99999999-9999-9999-9999-999999999999');

create or replace function pg_temp.as_user(uid text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
$$;

-- Owners create their businesses through the onboarding function
set role authenticated;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') \gset
select set_config('test.m1', public.create_merchant('Salon Yasmine', 'salon-yasmine', 'beauty_salon', '#C026D3', 'Casablanca', 'بطاقة الوفاء', 10, 'Brushing بالمجان')::text, false) \gset
select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') \gset
select set_config('test.m2', public.create_merchant('Café Atlas', 'cafe-atlas', 'cafe', '#B45309', 'Rabat', 'Carte fidélité', 8, 'Café offert', 'fr')::text, false) \gset
reset role;

-- Staff + customer data, written the way the server would (service role)
insert into public.merchant_users (merchant_id, user_id, role)
values (current_setting('test.m1')::uuid, '55555555-5555-5555-5555-555555555555', 'staff');

set role service_role;
insert into public.customers (merchant_id, name, phone, birth_day, birth_month)
select current_setting('test.m1')::uuid, 'Khadija', '+212612345678', 14, 2 union all
select current_setting('test.m1')::uuid, 'Youssef', '+212698765432', null, null union all
select current_setting('test.m2')::uuid, 'Salma',   '+212611111111', 1, 12;
insert into public.passes (merchant_id, customer_id, program_id)
select c.merchant_id, c.id, p.id from public.customers c join public.loyalty_programs p on p.merchant_id = c.merchant_id and p.active;
insert into public.visits (merchant_id, pass_id, staff_user_id)
select merchant_id, id, null from public.passes;
insert into public.apple_device_registrations (device_library_id, pass_id, push_token)
select 'device-1', id, 'token' from public.passes limit 1;
reset role;

-- ---------------------------------------------------------------------------
\echo '--- Owner A'
set role authenticated;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') \gset

do $$ begin
  assert (select count(*) from public.merchants) = 1, 'A should see only 1 business';
  assert (select count(*) from public.customers) = 2, 'A should see 2 customers';
  assert (select count(*) from public.customers where merchant_id = current_setting('test.m2')::uuid) = 0, 'A must not see B customers';
  assert (select count(*) from public.passes) = 2, 'A should see 2 passes';
  assert (select count(*) from public.visits) = 2, 'A should see 2 visits';
  assert (select count(*) from public.merchant_users) = 2, 'A should see team of 2';
  assert (select count(*) from public.apple_device_registrations) = 0, 'device registrations are server-only';
  raise notice 'PASS  owner sees only their own business data';
end $$;

do $$ begin
  update public.merchants set name = 'Salon Yasmine Maarif', brand_color = '#DB2777';
  assert (select name from public.merchants) = 'Salon Yasmine Maarif';
  raise notice 'PASS  owner can edit name and brand color';
end $$;

do $$ declare col text; begin
  foreach col in array array['paid_until', 'plan', 'status', 'slug'] loop
    begin
      execute format('update public.merchants set %I = %s', col,
        case col when 'paid_until' then '''2099-01-01''' when 'plan' then '''yearly''' when 'status' then '''suspended''' else '''new-slug''' end);
      raise exception 'FAIL: owner changed %', col;
    exception when insufficient_privilege then null;
    end;
  end loop;
  raise notice 'PASS  owner cannot change paid_until / plan / status / slug';
end $$;

do $$ begin
  update public.merchants set name = 'hacked' where id = current_setting('test.m2')::uuid;
  update public.customers set name = 'hacked' where merchant_id = current_setting('test.m2')::uuid;
  delete from public.customers where merchant_id = current_setting('test.m2')::uuid;
  reset role;
  assert (select name from public.merchants where id = current_setting('test.m2')::uuid) = 'Café Atlas', 'B business was modified';
  assert (select count(*) from public.customers where merchant_id = current_setting('test.m2')::uuid and name = 'Salma') = 1, 'B customer was modified';
  set role authenticated;
  raise notice 'PASS  owner cannot edit or delete another business''s data';
end $$;

do $$ begin
  update public.passes set stamps = 99;
  assert (select max(stamps) from public.passes) = 0, 'owner changed stamps directly';
  raise notice 'PASS  stamps cannot be changed directly from the browser';
end $$;

do $$ begin
  insert into public.customers (merchant_id, name, phone) values (current_setting('test.m1')::uuid, 'X', '+212600000000');
  raise exception 'FAIL: owner inserted customer directly';
exception when insufficient_privilege then raise notice 'PASS  customers are only created by the server';
end $$;

do $$ begin
  insert into public.merchants (name, slug, category) values ('Fake', 'fake-shop', 'other');
  raise exception 'FAIL: direct merchant insert';
exception when insufficient_privilege then raise notice 'PASS  businesses can only be created via create_merchant()';
end $$;

do $$ begin
  perform public.create_merchant('Second', 'second-shop', 'other', '#000000', null, 'T', 10, 'R');
  raise exception 'FAIL: second business created';
exception when raise_exception then raise notice 'PASS  one login = one business';
end $$;

do $$ begin
  insert into public.campaigns (merchant_id, type, title, message, status, scheduled_at)
  values (current_setting('test.m1')::uuid, 'manual', 'Promo', 'عرض خاص هاد الويكاند', 'scheduled', now() + interval '1 day');
  begin
    insert into public.campaigns (merchant_id, type, title, message, status, scheduled_at)
    values (current_setting('test.m2')::uuid, 'manual', 'Spam', 'spam', 'scheduled', now() + interval '1 day');
    raise exception 'FAIL: campaign for other business';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  owner creates campaigns only for their own business';
end $$;

do $$ begin
  begin
    insert into public.payments (merchant_id, amount_mad, method, period_start, period_end)
    values (current_setting('test.m1')::uuid, 0, 'cash', current_date, current_date + 365);
    raise exception 'FAIL: owner recorded own payment';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  owner cannot record payments';
end $$;

do $$ begin
  insert into storage.objects (bucket_id, name) values ('logos', current_setting('test.m1') || '/logo.png');
  begin
    insert into storage.objects (bucket_id, name) values ('logos', current_setting('test.m2') || '/logo.png');
    raise exception 'FAIL: uploaded into other business folder';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  logo upload only into own folder';
end $$;

-- ---------------------------------------------------------------------------
\echo '--- Staff S'
select pg_temp.as_user('55555555-5555-5555-5555-555555555555') \gset
do $$ begin
  assert (select count(*) from public.merchants) = 1, 'staff should see their business';
  assert (select count(*) from public.loyalty_programs) = 1, 'staff should see the program';
  assert (select count(*) from public.customers) = 0, 'staff must not list customers';
  assert (select count(*) from public.passes) = 0, 'staff must not list passes';
  assert (select count(*) from public.campaigns) = 0, 'staff must not see campaigns';
  update public.merchants set name = 'staff edit';
  delete from public.merchant_users where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert (select count(*) from public.merchant_users) = 2, 'staff removed owner';
  assert (select name from public.merchants) <> 'staff edit', 'staff edited business';
  raise notice 'PASS  staff see business + card settings only, cannot edit or list customers';
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('logos', current_setting('test.m1') || '/staff.png');
  raise exception 'FAIL: staff uploaded logo';
exception when insufficient_privilege then raise notice 'PASS  staff cannot upload logos';
end $$;

-- ---------------------------------------------------------------------------
\echo '--- Logged-in user with no business, and anonymous visitor'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e') \gset
do $$ begin
  assert (select count(*) from public.merchants) = 0;
  assert (select count(*) from public.customers) = 0;
  assert (select count(*) from public.passes) = 0;
  raise notice 'PASS  user with no business sees nothing';
end $$;
reset role;
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ declare t text; n bigint; begin
  -- "Sees nothing" = zero rows, or no access to the table at all
  -- (projects that don't grant tables to anonymous visitors automatically).
  foreach t in array array['merchants', 'customers', 'passes', 'payments'] loop
    begin
      execute format('select count(*) from public.%I', t) into n;
      if n <> 0 then raise exception 'FAIL: anon sees % rows in %', n, t; end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    perform public.create_merchant('Anon', 'anon-shop', 'other', '#000000', null, 'T', 10, 'R');
    raise exception 'FAIL: anon created business';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.is_slug_available('anything');
    raise exception 'FAIL: anon called is_slug_available';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  anonymous visitor sees nothing and cannot create a business';
end $$;
reset role;

-- ---------------------------------------------------------------------------
\echo '--- Super admin X'
set role authenticated;
select pg_temp.as_user('99999999-9999-9999-9999-999999999999') \gset
do $$ begin
  assert (select count(*) from public.merchants) = 2, 'admin sees all businesses';
  assert (select count(*) from public.customers) = 3, 'admin sees all customers';
  update public.merchants set paid_until = current_date + 30, plan = 'yearly' where id = current_setting('test.m1')::uuid;
  assert (select plan from public.merchants where id = current_setting('test.m1')::uuid) = 'yearly';
  insert into public.payments (merchant_id, amount_mad, method, period_start, period_end, reference)
  values (current_setting('test.m1')::uuid, 199, 'bank_transfer', current_date, current_date + 30, 'VIR-001');
  raise notice 'PASS  admin sees everything, extends subscription, records payment';
end $$;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') \gset
do $$ begin
  assert (select count(*) from public.payments) = 1, 'owner should see own payment';
  raise notice 'PASS  owner sees their own payment history';
end $$;
reset role;

-- ---------------------------------------------------------------------------
\echo '--- Data rules'
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e') \gset
do $$ declare s text; begin
  foreach s in array array['admin', 'fr', 'Hello World', 'a', '-shop', 'shop-'] loop
    begin
      perform public.create_merchant('Test', s, 'other', '#000000', null, 'T', 10, 'R');
      raise exception 'FAIL: bad slug % accepted', s;
    exception when check_violation then null;
    end;
  end loop;
  begin
    perform public.create_merchant('Test', 'cafe-atlas', 'other', '#000000', null, 'T', 10, 'R');
    raise exception 'FAIL: duplicate slug accepted';
  exception when unique_violation then null;
  end;
  begin
    perform public.create_merchant('Test', 'good-slug', 'other', 'red', null, 'T', 10, 'R');
    raise exception 'FAIL: bad color accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.create_merchant('Test', 'good-slug', 'other', '#000000', null, 'T', 50, 'R');
    raise exception 'FAIL: 50 stamps accepted';
  exception when check_violation then null;
  end;
  raise notice 'PASS  reserved / malformed / duplicate slugs, bad colors, bad stamp counts are refused';
end $$;

do $$ begin
  assert public.is_slug_available('new-shop') = true, 'free slug should be available';
  assert public.is_slug_available('cafe-atlas') = false, 'taken slug should not be available';
  assert public.is_slug_available('admin') = false, 'reserved slug should not be available';
  assert public.is_slug_available('Bad Slug') = false, 'malformed slug should not be available';
  raise notice 'PASS  slug availability check';
end $$;
reset role;

do $$ begin
  -- a pass that mixes a customer from business 1 with the program of business 2
  begin
    insert into public.passes (merchant_id, customer_id, program_id)
    select current_setting('test.m1')::uuid,
           (select id from public.customers where name = 'Youssef'),
           (select id from public.loyalty_programs where merchant_id = current_setting('test.m2')::uuid);
    raise exception 'FAIL: cross-business pass accepted';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.customers (merchant_id, name, phone) values (current_setting('test.m1')::uuid, 'Dup', '+212612345678');
    raise exception 'FAIL: duplicate phone accepted';
  exception when unique_violation then null;
  end;
  begin
    insert into public.customers (merchant_id, name, phone) values (current_setting('test.m1')::uuid, 'Bad', '0612345678');
    raise exception 'FAIL: non-international phone accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.customers (merchant_id, name, phone, birth_day) values (current_setting('test.m1')::uuid, 'Half', '+212600000001', 3);
    raise exception 'FAIL: birthday without month accepted';
  exception when check_violation then null;
  end;
  raise notice 'PASS  cards cannot mix businesses; phone unique + international; birthday needs day and month';
end $$;

do $$ declare c uuid; begin
  begin
    insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
    values (current_setting('test.m1')::uuid, 'slow_day', 'Slow', 'msg', 15, 'active');
    raise exception 'FAIL: slow_day without weekdays';
  exception when check_violation then null;
  end;
  begin
    insert into public.campaigns (merchant_id, type, title, message, send_hour, weekdays, status)
    values (current_setting('test.m1')::uuid, 'slow_day', 'Slow', 'msg', 15, '{2,9}', 'active');
    raise exception 'FAIL: weekday 9 accepted';
  exception when check_violation then null;
  end;
  insert into public.campaigns (merchant_id, type, title, message, send_hour, weekdays, status)
  values (current_setting('test.m1')::uuid, 'slow_day', 'Slow', 'msg', 15, '{2,3}', 'active') returning id into c;
  insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
  values (current_setting('test.m1')::uuid, 'birthday', 'Bday', 'عيد ميلاد سعيد', 10, 'active');
  begin
    insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
    values (current_setting('test.m1')::uuid, 'birthday', 'Bday 2', 'x', 11, 'active');
    raise exception 'FAIL: second birthday campaign';
  exception when unique_violation then null;
  end;
  insert into public.campaign_sends (campaign_id, merchant_id, run_date, type, message)
  values (c, current_setting('test.m1')::uuid, current_date, 'slow_day', 'msg');
  begin
    insert into public.campaign_sends (campaign_id, merchant_id, run_date, type, message)
    values (c, current_setting('test.m1')::uuid, current_date, 'slow_day', 'msg');
    raise exception 'FAIL: double send on same day';
  exception when unique_violation then null;
  end;
  raise notice 'PASS  campaign rules: slow-day needs valid weekdays+hour, one birthday automation, no double send per day';
end $$;

do $$ declare before timestamptz; begin
  select updated_at into before from public.passes limit 1;
  perform pg_sleep(0.01);
  update public.passes set stamps = 1 where updated_at = before;
  assert (select max(updated_at) from public.passes) > before, 'updated_at did not move';
  raise notice 'PASS  pass updated_at moves on every change (needed by Apple Wallet)';
end $$;

-- Owner removes staff; owner cannot remove themselves
set role authenticated;
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') \gset
do $$ begin
  delete from public.merchant_users where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert (select count(*) from public.merchant_users) = 2, 'owner removed themselves';
  delete from public.merchant_users where user_id = '55555555-5555-5555-5555-555555555555';
  assert (select count(*) from public.merchant_users) = 1, 'owner could not remove staff';
  raise notice 'PASS  owner can remove staff but not themselves';
end $$;

-- Admin deletes a whole business: everything belonging to it disappears
select pg_temp.as_user('99999999-9999-9999-9999-999999999999') \gset
delete from public.merchants where id = current_setting('test.m1')::uuid;
reset role;
do $$ begin
  assert (select count(*) from public.customers where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.passes where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.visits where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.campaigns where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.campaign_sends where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.payments where merchant_id = current_setting('test.m1')::uuid) = 0;
  assert (select count(*) from public.apple_device_registrations) = 0;
  assert (select count(*) from public.customers) = 1, 'other business must be untouched';
  raise notice 'PASS  deleting a business removes all its data and nothing else';
end $$;

\echo 'ALL TESTS PASSED'
