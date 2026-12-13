-- =============================================================================
-- Phase 4 checks: offers, birthday and slow-day messages, history, the
-- wallet-push hand-off and the scheduler.
-- Runs after rls_checks.sql (scripts/check-db.sh), on the same throwaway
-- database. Never run this against your real Supabase project.
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\echo '--- Campaigns (Phase 4)'

-- Test users
--   O = owner of "Café Promo"   S = staff there   X = owner of "Autre Promo"
--   V = owner of a business with no customers
insert into auth.users (id, email, email_confirmed_at) values
  ('0e000000-0000-0000-0000-000000000001', 'owner4@test', now()),
  ('0e000000-0000-0000-0000-000000000002', 'staff4@test.ma', now()),
  ('0e000000-0000-0000-0000-000000000003', 'other4@test', now()),
  ('0e000000-0000-0000-0000-000000000004', 'empty4@test', now());

create or replace function pg_temp.as_user(uid text) returns text language sql as $$
  -- Logged in with the email link ("otp"), which proves the email.
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated',
                                                            'amr', json_build_array(json_build_object('method', 'otp')))::text, false);
$$;
-- A time on the business's clock (Morocco).
create or replace function pg_temp.local(ts text) returns timestamptz language sql as $$
  select ts::timestamp at time zone 'Africa/Casablanca';
$$;
create or replace function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Africa/Casablanca')::date;
$$;

set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
select set_config('t.m', public.create_merchant('Café Promo', 'cafe-promo', 'cafe', '#0F766E', 'Rabat',
                                                'Carte café', 5, 'Café offert')::text, false) \gset
insert into public.staff_invites (merchant_id, email) values (current_setting('t.m')::uuid, 'staff4@test.ma');
select pg_temp.as_user('0e000000-0000-0000-0000-000000000002') \gset
select public.accept_staff_invite() \gset
select pg_temp.as_user('0e000000-0000-0000-0000-000000000003') \gset
select set_config('t.x', public.create_merchant('Autre Promo', 'autre-promo', 'other', '#111111', null,
                                                'Carte', 5, 'Cadeau')::text, false) \gset
select pg_temp.as_user('0e000000-0000-0000-0000-000000000004') \gset
select public.create_merchant('Vide Promo', 'vide-promo', 'other', '#222222', null, 'Carte', 5, 'Cadeau') \gset
reset role;

-- Customers: Amina (birthday 15 Dec), Badr (born 29 Feb), Chama (no birthday); Driss at the other business.
set role anon;
select set_config('request.jwt.claims', '', false) \gset
select public.join_program('cafe-promo', 'Amina', '+212611000001', 15, 12, 'ar', true) \gset
select public.join_program('cafe-promo', 'Badr', '+212611000002', 29, 2, 'fr', true) \gset
select public.join_program('cafe-promo', 'Chama', '+212611000003', null, null, 'ar', true) \gset
select public.join_program('autre-promo', 'Driss', '+212611000004', 15, 12, 'ar', true) \gset
reset role;

select set_config('t.amina', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.name = 'Amina' \gset
select set_config('t.badr', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.name = 'Badr' \gset
select set_config('t.chama', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.name = 'Chama' \gset
select set_config('t.driss', ps.id::text, false) from public.passes ps
  join public.customers c on c.id = ps.customer_id where c.name = 'Driss' \gset

-- Amina's card is in Apple Wallet (one iPhone), Badr's in Google Wallet.
insert into public.apple_device_registrations (device_library_id, pass_id, push_token)
values ('dev-amina', current_setting('t.amina')::uuid, 'aaaa1111aaaa1111aaaa1111');
update public.passes set google_object_id = '3388000000012345678.card-badr' where id = current_setting('t.badr')::uuid;


-- -----------------------------------------------------------------------------
-- Who would get a message
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; begin
  select * into r from public.campaign_audience();
  assert r.customers = 3 and r.wallet_cards = 2 and r.with_birthday = 2, format('audience %s', r);
  assert r.offers_today = 0 and r.offers_per_day = 3;
  raise notice 'PASS  owner sees how many customers a message reaches (and how many in a wallet)';
end $$;

select pg_temp.as_user('0e000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert (select count(*) from public.campaign_audience()) = 0, 'staff get no audience numbers';
  raise notice 'PASS  staff get no audience numbers';
end $$;


-- -----------------------------------------------------------------------------
-- Send an offer now
-- -----------------------------------------------------------------------------
select set_config('t.v0', version::text, false) from public.apple_updated_serials('dev-amina') \gset
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; s record; begin
  select * into r from public.send_offer_now('-20% على القهوة اليوم', '22222222-0000-0000-0000-000000000001');
  assert r.result = 'sent' and r.recipients = 3 and r.wallet_cards = 2, format('send %s', r);
  perform set_config('t.send1', r.send_id::text, false);

  select * into s from public.campaign_sends where id = r.send_id;
  assert s.type = 'manual' and s.message = '-20% على القهوة اليوم' and s.status = 'sending';
  assert s.recipients_count = 3 and s.wallet_count = 2 and s.run_date = pg_temp.today();
  assert (select count(*) from public.campaigns where type = 'manual' and status = 'sent') = 1;

  assert (select count(*) from public.passes
          where merchant_id = current_setting('t.m')::uuid
            and last_message = '-20% على القهوة اليوم' and last_send_id = r.send_id
            and last_message_at is not null) = 3, 'every card gets the message';

  select * into r from public.send_offer_now('-20% على القهوة اليوم', '22222222-0000-0000-0000-000000000001');
  assert r.result = 'duplicate' and r.send_id = current_setting('t.send1')::uuid, 'same tap twice = one send';
  assert (select count(*) from public.campaign_sends) = 1;
  raise notice 'PASS  owner sends an offer to every customer; a double tap sends once';
end $$;

reset role;
do $$ begin
  assert (select last_message from public.passes where id = current_setting('t.driss')::uuid) is null,
    'other business untouched';
  raise notice 'PASS  the offer does not reach another business''s customers';
  assert (select count(*) from public.apple_updated_serials('dev-amina', current_setting('t.v0')::bigint)) = 1,
    'the iPhone sees the card as changed';
  raise notice 'PASS  after an offer the iPhone sees the card as updated (it downloads it and notifies)';
end $$;
set role authenticated;

do $$ begin
  begin
    perform public.send_offer_now(repeat('x', 151), gen_random_uuid());
    raise exception 'FAIL: 151 characters accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.send_offer_now('   ', gen_random_uuid());
    raise exception 'FAIL: empty message accepted';
  exception when invalid_parameter_value then null;
  end;
  raise notice 'PASS  messages must have 1 to 150 characters';
end $$;


-- -----------------------------------------------------------------------------
-- Telling the wallets (owner, right after "send now")
-- -----------------------------------------------------------------------------
do $$ declare n integer; r record; begin
  select count(*) into n from public.claim_campaign_push(current_setting('t.send1')::uuid);
  assert n = 2, format('cards in a wallet expected 2, got %s', n);
  select * into r from public.claim_campaign_push(current_setting('t.send1')::uuid);
  assert not found, 'a send just claimed is not handed out again';
  raise notice 'PASS  owner gets the cards to notify (only those in a wallet), once';
end $$;

-- 10 minutes later (the first try crashed?), it can be taken again.
reset role;
update public.campaign_sends set last_push_at = now() - interval '11 minutes'
where id = current_setting('t.send1')::uuid;
set role authenticated;
create temp table claimed as select * from public.claim_campaign_push(current_setting('t.send1')::uuid);
do $$ declare r record; begin
  select * into r from claimed where pass_id = current_setting('t.amina')::uuid;
  assert r.push_tokens = '{aaaa1111aaaa1111aaaa1111}' and r.send_message = '-20% على القهوة اليوم';
  assert r.serial_number is not null and r.merchant_name = 'Café Promo' and r.customer_name = 'Amina';
  assert r.customer_locale = 'ar' and r.stamps_required = 5 and r.last_message = '-20% على القهوة اليوم';
  select * into r from claimed where pass_id = current_setting('t.badr')::uuid;
  assert r.google_object_id = '3388000000012345678.card-badr' and r.push_tokens = '{}';
  assert (select count(*) from public.claim_campaign_push(current_setting('t.send1')::uuid)) = 0, 'guarded again';
  raise notice 'PASS  a send can be retried after 10 minutes, with push tokens, Google ids and the message';
end $$;
reset role;
do $$ begin
  assert (select push_attempts from public.campaign_sends where id = current_setting('t.send1')::uuid) = 2;
end $$;

-- Another owner, staff and visitors can't take or finish it.
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000003') \gset
do $$ begin
  assert (select count(*) from public.claim_campaign_push(current_setting('t.send1')::uuid)) = 0;
  assert not public.finish_campaign_push(current_setting('t.send1')::uuid, 0, '{aaaa1111aaaa1111aaaa1111}');
  raise notice 'PASS  another owner cannot finish the send or remove its devices';
end $$;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert not public.finish_campaign_push(current_setting('t.send1')::uuid, 0, '{}');
  assert (select count(*) from public.campaign_sends) = 0, 'staff cannot read the history';
  assert (select count(*) from public.campaigns) = 0, 'staff cannot read campaigns';
  assert (select result from public.send_offer_now('staff spam', gen_random_uuid())) = 'not_owner';
  raise notice 'PASS  staff cannot send offers, read campaigns or the history';
end $$;
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ begin
  assert not public.finish_campaign_push(current_setting('t.send1')::uuid, 0, '{}');
  assert (select count(*) from public.claim_campaign_push(current_setting('t.send1')::uuid)) = 0;
  begin
    perform public.send_offer_now('anon spam', gen_random_uuid());
    raise exception 'FAIL: visitor sent an offer';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.campaign_audience();
    raise exception 'FAIL: visitor read audience';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  visitors cannot send, read numbers, take or finish a push';
end $$;
reset role;
do $$ begin
  assert (select status from public.campaign_sends where id = current_setting('t.send1')::uuid) = 'sending';
  assert (select count(*) from public.apple_device_registrations where pass_id = current_setting('t.amina')::uuid) = 1;
end $$;

set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare s record; begin
  assert public.finish_campaign_push(current_setting('t.send1')::uuid, 1, '{aaaa1111aaaa1111aaaa1111}');
  select * into s from public.campaign_sends where id = current_setting('t.send1')::uuid;
  assert s.status = 'sent' and s.push_failed = 1 and s.finished_at is not null;
  assert not public.finish_campaign_push(current_setting('t.send1')::uuid, 0, '{}'), 'finishing twice changes nothing';
  raise notice 'PASS  owner marks the send as done; failures are counted';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.apple_device_registrations where pass_id = current_setting('t.amina')::uuid) = 0,
    'dead iPhone removed';
  insert into public.apple_device_registrations (device_library_id, pass_id, push_token)
  values ('dev-amina', current_setting('t.amina')::uuid, 'bbbb2222bbbb2222bbbb2222');
  raise notice 'PASS  iPhones that Apple says are gone are forgotten';
end $$;


-- -----------------------------------------------------------------------------
-- The same message twice still changes the card (iPhone notification)
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; begin
  select * into r from public.send_offer_now('-20% على القهوة اليوم', gen_random_uuid());
  assert r.result = 'sent';
  assert (select count(*) from public.passes where merchant_id = current_setting('t.m')::uuid
          and last_message = '-20% على القهوة اليوم' || chr(8203)) = 3, 'same text gets the invisible mark';
  select * into r from public.send_offer_now('-20% على القهوة اليوم', gen_random_uuid());
  assert (select count(*) from public.passes where merchant_id = current_setting('t.m')::uuid
          and last_message = '-20% على القهوة اليوم') = 3, 'and loses it the next time';
  raise notice 'PASS  sending the same text again still changes the card (so iPhones notify)';
end $$;

do $$ declare r record; begin
  select * into r from public.send_offer_now('4th offer today', gen_random_uuid());
  assert r.result = 'daily_limit' and r.send_id is null, format('got %s', r);
  assert (select offers_today from public.campaign_audience()) = 3;
  raise notice 'PASS  at most 3 offers per day';
end $$;

select pg_temp.as_user('0e000000-0000-0000-0000-000000000004') \gset
do $$ begin
  assert (select result from public.send_offer_now('nobody here', gen_random_uuid())) = 'no_customers';
  assert (select count(*) from public.campaigns) = 0, 'nothing saved';
  raise notice 'PASS  a business with no customers sends nothing';
end $$;


-- -----------------------------------------------------------------------------
-- Planned offers
-- -----------------------------------------------------------------------------
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; begin
  select * into r from public.schedule_offer('Promo vendredi', pg_temp.today() - 1, 10, gen_random_uuid());
  assert r.result = 'in_past';
  select * into r from public.schedule_offer('Promo lointaine', pg_temp.today() + 90, 10, gen_random_uuid());
  assert r.result = 'too_far';
  begin
    perform public.schedule_offer('Trop tôt', pg_temp.today() + 2, 7, gen_random_uuid());
    raise exception 'FAIL: 07:00 accepted';
  exception when invalid_parameter_value then null;
  end;

  select * into r from public.schedule_offer('Promo du week-end', pg_temp.today() + 2, 10, '33333333-0000-0000-0000-000000000001');
  assert r.result = 'scheduled' and r.scheduled_at = ((pg_temp.today() + 2) + time '10:00') at time zone 'Africa/Casablanca',
    format('scheduled %s', r);
  perform set_config('t.c1', r.campaign_id::text, false);
  select * into r from public.schedule_offer('Promo du week-end', pg_temp.today() + 2, 10, '33333333-0000-0000-0000-000000000001');
  assert r.result = 'duplicate' and r.campaign_id = current_setting('t.c1')::uuid;
  raise notice 'PASS  offers can be planned between tomorrow-ish and 60 days, 08:00-22:00, once per tap';
end $$;

do $$ begin
  update public.campaigns set status = 'cancelled' where id = current_setting('t.c1')::uuid and status = 'scheduled';
  assert (select status from public.campaigns where id = current_setting('t.c1')::uuid) = 'cancelled';
  begin
    update public.campaigns set status = 'scheduled' where id = current_setting('t.c1')::uuid;
    raise exception 'FAIL: cancelled offer planned again';
  exception when invalid_parameter_value then null;
  end;
  begin
    update public.campaigns set type = 'slow_day', send_hour = 10, weekdays = '{1}', status = 'active',
                                scheduled_at = null
    where id = current_setting('t.c1')::uuid;
    raise exception 'FAIL: campaign changed type';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  owner cancels a planned offer; sent/cancelled offers stay that way';
end $$;

do $$ declare r record; i integer; begin
  select * into r from public.schedule_offer('Offre du lundi', pg_temp.today() + 3, 11, gen_random_uuid());
  perform set_config('t.c2', r.campaign_id::text, false);
  select * into r from public.schedule_offer('Offre oubliée', pg_temp.today() + 4, 12, gen_random_uuid());
  perform set_config('t.c3', r.campaign_id::text, false);
  for i in 1..8 loop
    perform public.schedule_offer('Offre ' || i, pg_temp.today() + 5, 12, gen_random_uuid());
  end loop;
  select * into r from public.schedule_offer('Offre 11', pg_temp.today() + 5, 12, gen_random_uuid());
  assert r.result = 'too_many', format('got %s', r);
  update public.campaigns set status = 'cancelled' where status = 'scheduled' and title like 'Offre _';
  raise notice 'PASS  at most 10 planned offers waiting';
end $$;
reset role;

do $$ declare n integer; s record; begin
  -- 5 minutes after the planned time: it goes out.
  n := private.deliver_due_campaigns(
    (select scheduled_at + interval '5 minutes' from public.campaigns where id = current_setting('t.c2')::uuid));
  assert n = 1, format('expected 1 send, got %s', n);
  assert (select status from public.campaigns where id = current_setting('t.c2')::uuid) = 'sent';
  select * into s from public.campaign_sends where campaign_id = current_setting('t.c2')::uuid;
  assert s.message = 'Offre du lundi' and s.recipients_count = 3 and s.run_date = pg_temp.today() + 3;
  assert s.scheduled_for = (select scheduled_at from public.campaigns where id = current_setting('t.c2')::uuid);
  assert private.deliver_due_campaigns(
    (select scheduled_at + interval '15 minutes' from public.campaigns where id = current_setting('t.c2')::uuid)) = 0,
    'sent once';
  raise notice 'PASS  a planned offer goes out at its time, once';

  -- More than 2 hours late (the scheduler was off): not sent, and the history says so.
  n := private.deliver_due_campaigns(
    (select scheduled_at + interval '3 hours' from public.campaigns where id = current_setting('t.c3')::uuid));
  assert n = 0;
  assert (select status from public.campaigns where id = current_setting('t.c3')::uuid) = 'cancelled';
  select * into s from public.campaign_sends where campaign_id = current_setting('t.c3')::uuid;
  assert s.status = 'failed' and s.error = 'missed' and s.recipients_count = 0;
  raise notice 'PASS  an offer more than 2 hours late is not sent (history shows "missed")';
end $$;


-- -----------------------------------------------------------------------------
-- Birthday messages
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ begin
  insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
  values (current_setting('t.m')::uuid, 'birthday', 'Anniversaire', 'عيد ميلاد سعيد 🎂 قهوة فابور هاد السيمانة', 10, 'active');
  begin
    insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
    values (current_setting('t.m')::uuid, 'birthday', 'Anniversaire', 'Trop tôt', 6, 'active');
    raise exception 'FAIL: 06:00 accepted';
  exception when check_violation then null;
  end;
end $$;
reset role;

do $$ declare n integer; begin
  assert private.deliver_due_campaigns(pg_temp.local('2027-12-15 09:55')) = 0, 'not before 10:00';
  n := private.deliver_due_campaigns(pg_temp.local('2027-12-15 10:05'));
  assert n = 1, format('got %s', n);
  assert (select recipients_count from public.campaign_sends where type = 'birthday' and run_date = '2027-12-15') = 1;
  assert (select last_message from public.passes where id = current_setting('t.amina')::uuid)
         = 'عيد ميلاد سعيد 🎂 قهوة فابور هاد السيمانة';
  assert (select last_message from public.passes where id = current_setting('t.chama')::uuid) not like 'عيد%',
    'only the birthday customer';
  assert (select last_message from public.passes where id = current_setting('t.driss')::uuid) is null,
    'not another business''s customer';
  assert private.deliver_due_campaigns(pg_temp.local('2027-12-15 10:45')) = 0, 'once a day';
  assert private.deliver_due_campaigns(pg_temp.local('2027-12-16 10:05')) = 0, 'no birthday that day';
  assert (select count(*) from public.campaign_sends where type = 'birthday') = 1, 'no empty history rows';
  raise notice 'PASS  birthday message goes to that day''s birthdays only, once, from the chosen hour';

  assert private.deliver_due_campaigns(pg_temp.local('2027-02-28 12:30')) = 0, 'not 2 hours after the hour';
  assert private.deliver_due_campaigns(pg_temp.local('2027-02-28 11:59')) = 1, '29 Feb celebrates on 28 Feb';
  assert (select last_send_id from public.passes where id = current_setting('t.badr')::uuid)
         = (select id from public.campaign_sends where type = 'birthday' and run_date = '2027-02-28');
  assert private.deliver_due_campaigns(pg_temp.local('2028-02-28 10:05')) = 0, 'leap year: wait for the 29th';
  assert private.deliver_due_campaigns(pg_temp.local('2028-02-29 10:05')) = 1;
  raise notice 'PASS  born on 29 February: message on 28 February, or the 29th in leap years';

  update public.campaigns set status = 'paused' where type = 'birthday' and merchant_id = current_setting('t.m')::uuid;
  assert private.deliver_due_campaigns(pg_temp.local('2028-12-15 10:05')) = 0, 'paused';
  update public.campaigns set status = 'active' where type = 'birthday' and merchant_id = current_setting('t.m')::uuid;
  raise notice 'PASS  a paused birthday message is not sent';
end $$;


-- -----------------------------------------------------------------------------
-- Slow-day messages
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ begin
  assert extract(isodow from date '2027-12-14') = 2, '14 Dec 2027 is a Tuesday';
  insert into public.campaigns (merchant_id, type, title, message, weekdays, send_hour, status)
  values (current_setting('t.m')::uuid, 'slow_day', 'Mardi', 'الثلاثاء: قهوة + كرواسون ب 15 درهم', '{2}', 15, 'active');
end $$;
reset role;
select set_config('t.slow', id::text, false) from public.campaigns where type = 'slow_day' and title = 'Mardi' \gset

do $$ declare n integer; begin
  n := private.deliver_due_campaigns(pg_temp.local('2027-12-14 15:05'));
  assert n = 1, format('got %s', n);
  assert (select count(*) from public.passes where merchant_id = current_setting('t.m')::uuid
          and last_message = 'الثلاثاء: قهوة + كرواسون ب 15 درهم') = 3, 'every card';
  assert private.deliver_due_campaigns(pg_temp.local('2027-12-15 15:05')) = 0, 'not on Wednesday';
  assert private.deliver_due_campaigns(pg_temp.local('2027-12-28 17:30')) = 0, 'not 2 hours after the hour';
  raise notice 'PASS  slow-day message goes out on the chosen weekday and hour';

  -- Next Tuesday, same text: cards that still show it get the invisible mark.
  perform private.deliver_due_campaigns(pg_temp.local('2027-12-21 15:00'));
  assert (select last_message from public.passes where id = current_setting('t.chama')::uuid)
         = 'الثلاثاء: قهوة + كرواسون ب 15 درهم' || chr(8203);
  raise notice 'PASS  the weekly message still notifies when the text has not changed';
end $$;

set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ declare i integer; begin
  for i in 2..5 loop
    insert into public.campaigns (merchant_id, type, title, message, weekdays, send_hour, status)
    values (current_setting('t.m')::uuid, 'slow_day', 'Slow ' || i, 'msg ' || i, '{1}', 9, 'paused');
  end loop;
  begin
    insert into public.campaigns (merchant_id, type, title, message, weekdays, send_hour, status)
    values (current_setting('t.m')::uuid, 'slow_day', 'Slow 6', 'msg 6', '{1}', 9, 'active');
    raise exception 'FAIL: 6th slow-day message';
  exception when sqlstate '54000' then null;
  end;
  delete from public.campaigns where type = 'slow_day' and title like 'Slow _';
  raise notice 'PASS  at most 5 slow-day messages';

  delete from public.campaigns where id = current_setting('t.slow')::uuid;
  assert (select count(*) from public.campaign_sends where type = 'slow_day' and campaign_id is null) = 2,
    'history kept after deleting the campaign';
  raise notice 'PASS  deleting a campaign keeps its history';
end $$;

-- Another owner's campaigns and history stay invisible.
select pg_temp.as_user('0e000000-0000-0000-0000-000000000003') \gset
do $$ begin
  assert (select count(*) from public.campaigns) = 0 and (select count(*) from public.campaign_sends) = 0;
  begin
    insert into public.campaigns (merchant_id, type, title, message, send_hour, status)
    values (current_setting('t.m')::uuid, 'birthday', 'x', 'x', 10, 'active');
    raise exception 'FAIL: campaign in another business';
  exception when insufficient_privilege or unique_violation then null;
  end;
  insert into public.campaigns (merchant_id, type, title, message, weekdays, send_hour, status)
  values (current_setting('t.x')::uuid, 'slow_day', 'Mardi X', 'X promo', '{2}', 15, 'active');
  raise notice 'PASS  owners see and change only their own campaigns';
end $$;

-- A business whose subscription ended sends nothing.
reset role;
select set_config('request.jwt.claims', '', false) \gset
update public.merchants set paid_until = current_date - 1 where id = current_setting('t.x')::uuid;
do $$ begin
  perform private.deliver_due_campaigns(pg_temp.local('2028-01-04 15:05'));
  assert (select count(*) from public.campaign_sends where merchant_id = current_setting('t.x')::uuid) = 0;
end $$;
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000003') \gset
do $$ begin
  assert (select result from public.send_offer_now('X offer', gen_random_uuid())) = 'not_active';
  assert (select result from public.schedule_offer('X offer', pg_temp.today() + 2, 10, gen_random_uuid())) = 'not_active';
  raise notice 'PASS  unpaid business: no offers, no automatic messages';
end $$;
reset role;


-- -----------------------------------------------------------------------------
-- The scheduler's call to the website (no login, with the secret)
-- -----------------------------------------------------------------------------
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ begin
  begin
    perform public.campaign_pushes_due(repeat('ab', 32));
    raise exception 'FAIL: unknown secret accepted';
  exception when sqlstate '28000' then null;
  end;
  raise notice 'PASS  no scheduler set up: the website''s cron address refuses everything';
end $$;
reset role;

insert into private.scheduler_settings (site_url, secret) values ('https://yamouri.test', repeat('ab', 32));
-- The send whose message is now on Amina's card (in Apple Wallet) is waiting for its wallets.
-- (Older sends whose message was replaced since have nothing left to tell.)
select set_config('t.waiting', last_send_id::text, false) from public.passes where id = current_setting('t.amina')::uuid \gset
update public.campaign_sends set status = 'sending', push_attempts = 0, last_push_at = null, finished_at = null
where id = current_setting('t.waiting')::uuid;

set role anon;
do $$ declare ids uuid[]; n integer; begin
  begin
    perform public.campaign_pushes_due(repeat('cd', 32));
    raise exception 'FAIL: wrong secret accepted';
  exception when sqlstate '28000' then null;
  end;
  ids := array(select public.campaign_pushes_due(repeat('ab', 32)));
  assert current_setting('t.waiting')::uuid = any (ids), 'the waiting send is listed';

  assert (select count(*) from public.claim_campaign_push(current_setting('t.waiting')::uuid, null)) = 0,
    'no secret, no cards';
  select count(*) into n from public.claim_campaign_push(current_setting('t.waiting')::uuid, repeat('ab', 32));
  assert n >= 1, 'scheduler gets the cards';
  assert public.finish_campaign_push(current_setting('t.waiting')::uuid, 0, '{}', repeat('ab', 32));
  raise notice 'PASS  with the secret, the scheduler gets the waiting sends, their cards, and finishes them';
end $$;
reset role;

do $$ declare s record; begin
  select * into s from public.campaign_sends where id = current_setting('t.waiting')::uuid;
  assert s.status = 'sent';
  -- Tried 3 times already: give up (the message is on the cards anyway).
  update public.campaign_sends
  set status = 'sending', push_attempts = 3, last_push_at = now() - interval '20 minutes', finished_at = null
  where id = s.id;
  perform public.campaign_pushes_due(repeat('ab', 32));
  select * into s from public.campaign_sends where id = s.id;
  assert s.status = 'sent' and s.error = 'wallet_push_incomplete';
  -- A day old and never pushed (no website with wallet keys): closed by the scheduler itself.
  update public.campaign_sends
  set status = 'sending', push_attempts = 0, last_push_at = null, error = null, finished_at = null,
      started_at = now() - interval '25 hours'
  where id = s.id;
  perform private.campaign_tick();
  select * into s from public.campaign_sends where id = s.id;
  assert s.status = 'sent' and s.error = 'wallet_push_incomplete', 'closed by the tick';
  raise notice 'PASS  after 3 tries, or a day, the send is closed and marked as incomplete';
end $$;

-- Nobody but the database owner can run the scheduler or read its secret.
set role authenticated;
select pg_temp.as_user('0e000000-0000-0000-0000-000000000001') \gset
do $$ begin
  begin
    perform private.deliver_due_campaigns();
    raise exception 'FAIL: owner ran the scheduler';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.start_campaign_scheduler('https://evil.test');
    raise exception 'FAIL: owner changed the scheduler';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from private.scheduler_settings;
    raise exception 'FAIL: owner read the secret';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  owners cannot run the scheduler or read its secret';
end $$;
reset role;


-- -----------------------------------------------------------------------------
-- Turning the scheduler on (pg_cron + pg_net), with stand-ins for both
-- -----------------------------------------------------------------------------
do $$ begin
  begin
    perform private.start_campaign_scheduler('http://yamouri.test');
    raise exception 'FAIL: http accepted';
  exception when raise_exception then null;
  end;
  begin
    perform private.start_campaign_scheduler('https://yamouri.test');
    raise exception 'FAIL: started without pg_cron';
  exception when raise_exception then
    assert sqlerrm like '%pg_cron%';
  end;
  raise notice 'PASS  the scheduler explains what is missing (https address, pg_cron, pg_net)';
end $$;

create schema cron;
create table cron.jobs (jobname text primary key, schedule text, command text);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $$
  insert into cron.jobs values (job_name, schedule, command)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command;
  select 1::bigint;
$$;
create function cron.unschedule(job_name text) returns boolean language sql as $$
  delete from cron.jobs where jobname = job_name returning true;
$$;
create schema net;
create table net.calls (url text, body jsonb, headers jsonb, timeout_milliseconds integer);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}',
                              headers jsonb default '{}', timeout_milliseconds integer default 5000)
returns bigint language sql as $$
  insert into net.calls values (url, body, headers, timeout_milliseconds);
  select 1::bigint;
$$;

do $$ declare r text; begin
  r := private.start_campaign_scheduler(' https://yamouri.ma/ ');
  assert r like 'OK:%', r;
  assert (select site_url from private.scheduler_settings) = 'https://yamouri.ma';
  assert (select secret from private.scheduler_settings) = repeat('ab', 32), 'the secret is kept';
  perform private.start_campaign_scheduler('https://yamouri.ma');
  assert (select count(*) from cron.jobs) = 1;
  assert (select schedule from cron.jobs where jobname = 'yamouri-campaigns') = '*/10 * * * *';
  assert (select command from cron.jobs) = 'select private.campaign_tick()';
  raise notice 'PASS  the scheduler is set up once, every 10 minutes (running it again replaces it)';
end $$;

do $$ declare r text; c record; begin
  update public.campaign_sends set status = 'sent' where status = 'sending';
  r := private.campaign_tick();
  assert (select count(*) from net.calls) = 0, format('nothing to tell: no call (%s)', r);

  update public.campaign_sends
  set status = 'sending', push_attempts = 0, last_push_at = null, error = null, finished_at = null,
      started_at = now()
  where id = current_setting('t.waiting')::uuid;
  r := private.campaign_tick();
  select * into c from net.calls;
  assert c.url = 'https://yamouri.ma/api/cron/campaigns', c.url;
  assert c.headers ->> 'Authorization' = 'Bearer ' || repeat('ab', 32);
  raise notice 'PASS  every 10 minutes: sends what is due, then asks the website to tell the wallets';
end $$;

do $$ begin
  assert private.stop_campaign_scheduler() like 'Stopped%';
  assert (select count(*) from cron.jobs) = 0;
  raise notice 'PASS  the scheduler can be stopped';
end $$;

\echo 'ALL PHASE 4 CHECKS PASSED'
