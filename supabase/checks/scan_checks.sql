-- =============================================================================
-- Phase 3 checks: team invitations, the scan screen (stamps, rewards, undo),
-- the Apple Wallet web service and the wallet update helpers.
-- Runs after the earlier checks (scripts/check-db.sh), on the same throwaway
-- database. Never run this against your real Supabase project.
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\echo '--- Team, scanning and wallet updates (Phase 3)'

-- Test users
--   O = owner of "Café Scan"        S = invited staff (email confirmed)
--   U = invited, email NOT confirmed X = owner of another business
--   N = logged in, no invitation
insert into auth.users (id, email, email_confirmed_at) values
  ('0d000000-0000-0000-0000-000000000001', 'owner3@test', now()),
  ('0d000000-0000-0000-0000-000000000002', 'staff3@test.ma', now()),
  ('0d000000-0000-0000-0000-000000000003', 'unconfirmed3@test.ma', null),
  ('0d000000-0000-0000-0000-000000000004', 'other3@test', now()),
  ('0d000000-0000-0000-0000-000000000005', 'nobody3@test', now());

create or replace function pg_temp.as_user(uid text) returns text language sql as $$
  -- Logged in with the email link ("otp"), which proves the email.
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated',
                                                            'amr', json_build_array(json_build_object('method', 'otp')))::text, false);
$$;

set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
select set_config('t.m', public.create_merchant('Café Scan', 'cafe-scan', 'cafe', '#0F766E', 'Tanger',
                                                'Carte café', 4, 'Café offert')::text, false) \gset
select pg_temp.as_user('0d000000-0000-0000-0000-000000000004') \gset
select set_config('t.other', public.create_merchant('Autre Shop', 'autre-shop', 'other', '#111111', null,
                                                    'Carte', 5, 'Cadeau')::text, false) \gset
reset role;

-- Two customers sign up on the public pages.
set role anon;
select set_config('request.jwt.claims', '', false) \gset
select set_config('t.serial', card_serial, false), set_config('t.token', card_token, false)
from public.join_program('cafe-scan', 'Nadia', '+212655443322', null, null, 'fr', true) \gset
select set_config('t.other_serial', card_serial, false)
from public.join_program('autre-shop', 'Karim', '+212655000000', null, null, 'ar', true) \gset
reset role;
select set_config('t.pass', id::text, false) from public.passes where serial_number = current_setting('t.serial') \gset


-- -----------------------------------------------------------------------------
-- Team invitations
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
do $$ begin
  insert into public.staff_invites (merchant_id, email, display_name)
  values (current_setting('t.m')::uuid, 'staff3@test.ma', 'Hassan'),
         (current_setting('t.m')::uuid, 'unconfirmed3@test.ma', null);
  assert (select count(*) from public.staff_invites) = 2;
  begin
    insert into public.staff_invites (merchant_id, email) values (current_setting('t.m')::uuid, 'Not An Email');
    raise exception 'FAIL: bad email accepted';
  exception when check_violation then null;
  end;
  raise notice 'PASS  owner invites staff by email (bad emails refused)';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000004') \gset
do $$ begin
  assert (select count(*) from public.staff_invites) = 0, 'other owner must not see the invitations';
  begin
    insert into public.staff_invites (merchant_id, email) values (current_setting('t.m')::uuid, 'spy@test.ma');
    raise exception 'FAIL: invited staff into someone else''s business';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  another owner cannot see or add invitations';
end $$;

-- Logged in with a password: Supabase marks every new email "confirmed" by itself
-- (Confirm email is off), so the password alone must not use the invitation.
select set_config('request.jwt.claims', json_build_object(
  'sub', '0d000000-0000-0000-0000-000000000002', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password')))::text, false) \gset
do $$ begin
  assert public.accept_staff_invite() = 'confirm_email', 'a password login must confirm the email first';
  assert public.accept_staff_invite() = 'confirm_email', 'still waiting, nothing changed';
  assert not exists (select 1 from public.merchant_users where user_id = '0d000000-0000-0000-0000-000000000002');
  raise notice 'PASS  invited person logged in with a password must open the email link first';
end $$;

-- A login token without any method (or a broken one) proves nothing either.
select set_config('request.jwt.claims', json_build_object(
  'sub', '0d000000-0000-0000-0000-000000000002', 'role', 'authenticated', 'amr', 'otp')::text, false) \gset
do $$ begin
  assert public.accept_staff_invite() = 'confirm_email', 'amr that is not a list must not count';
end $$;
select set_config('request.jwt.claims', json_build_object(
  'sub', '0d000000-0000-0000-0000-000000000002', 'role', 'authenticated')::text, false) \gset
do $$ begin
  assert public.accept_staff_invite() = 'confirm_email', 'no amr must not count';
  raise notice 'PASS  a login token without a proven method does not use the invitation';
end $$;

-- Google (oauth) proves the email: joins straight away. Shown on a copy of
-- the invitation so the email-link login below can still be tested.
reset role;
insert into auth.users (id, email, email_confirmed_at) values ('0d000000-0000-0000-0000-000000000006', 'google3@test.ma', now());
insert into public.staff_invites (merchant_id, email) values (current_setting('t.m')::uuid, 'google3@test.ma');
set role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'sub', '0d000000-0000-0000-0000-000000000006', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'oauth', 'timestamp', 1)))::text, false) \gset
do $$ begin
  assert public.accept_staff_invite() = 'joined', 'Google login should join';
  raise notice 'PASS  invited person who logs in with Google joins';
end $$;
reset role;
delete from public.merchant_users where user_id = '0d000000-0000-0000-0000-000000000006';
delete from auth.users where id = '0d000000-0000-0000-0000-000000000006';
set role authenticated;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert public.accept_staff_invite() = 'joined', 'invited staff should join';
  assert public.accept_staff_invite() = 'member', 'second call changes nothing';
  raise notice 'PASS  invited person joins as staff after logging in';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000003') \gset
do $$ begin
  assert public.accept_staff_invite() = 'none', 'unconfirmed email must not join';
  raise notice 'PASS  an unconfirmed email cannot use an invitation';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000005') \gset
do $$ begin
  assert public.accept_staff_invite() = 'none';
  raise notice 'PASS  no invitation: nothing happens';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
do $$ declare r record; begin
  select * into r from public.team_members() where email = 'staff3@test.ma';
  assert r.role = 'staff' and r.display_name = 'Hassan' and not r.is_me, 'staff row with name from the invitation';
  assert (select count(*) from public.team_members()) = 2;
  assert (select is_me from public.team_members() where role = 'owner');
  assert (select count(*) from public.staff_invites) = 1, 'used invitation is removed';
  raise notice 'PASS  owner sees the team with emails; used invitation is gone';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert (select count(*) from public.team_members()) = 0, 'staff must not list the team';
  assert (select count(*) from public.staff_invites) = 0, 'staff must not see invitations';
  assert (select count(*) from public.customers) = 0, 'staff must not read the customer list';
  assert (select count(*) from public.passes) = 0, 'staff must not read all cards';
  raise notice 'PASS  staff cannot list the team, invitations, customers or cards';
end $$;


-- -----------------------------------------------------------------------------
-- Finding a card (staff)
-- -----------------------------------------------------------------------------
do $$ declare r record; begin
  select * into r from public.find_card(p_serial => current_setting('t.serial'));
  assert r.customer_name = 'Nadia' and r.phone_end = '3322' and r.stamps = 0 and r.stamps_required = 4;
  assert r.business_active and r.last_visit_at is null;
  assert (select count(*) from public.find_card(p_phone => '+212655443322')) = 1, 'find by phone';
  assert (select count(*) from public.find_card(p_card_number => left(current_setting('t.serial'), 8))) = 1, 'find by card number';
  assert (select count(*) from public.find_card(p_serial => current_setting('t.other_serial'))) = 0,
    'a card from another business is invisible';
  assert (select count(*) from public.find_card(p_phone => '+212655000000')) = 0, 'other business phone: nothing';
  assert (select count(*) from public.find_card()) = 0, 'no search: nothing';
  assert (select count(*) from public.find_card(p_card_number => '%')) = 0, 'wildcards are refused';
  raise notice 'PASS  staff find one card by QR code, card number or phone, only in their business';
end $$;


-- -----------------------------------------------------------------------------
-- Stamps and rewards (stamps_required = 4)
-- -----------------------------------------------------------------------------
do $$ declare r record; begin
  select * into r from public.add_stamps(current_setting('t.pass')::uuid, 1, '11111111-0000-0000-0000-000000000001');
  assert r.result = 'added' and r.stamps = 1 and r.stamps_required = 4 and r.visit_id is not null;
  select * into r from public.add_stamps(current_setting('t.pass')::uuid, 1, '11111111-0000-0000-0000-000000000001');
  assert r.result = 'duplicate' and r.stamps = 1, 'same request twice must add only once';
  begin
    perform public.add_stamps(current_setting('t.pass')::uuid, 0, gen_random_uuid());
    raise exception 'FAIL: 0 stamps accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.add_stamps(current_setting('t.pass')::uuid, 11, gen_random_uuid());
    raise exception 'FAIL: 11 stamps accepted';
  exception when invalid_parameter_value then null;
  end;
  assert (select stamps from public.find_card(p_serial => current_setting('t.serial'))) = 1;
  assert (select last_visit_at from public.find_card(p_serial => current_setting('t.serial'))) is not null;
  raise notice 'PASS  staff add stamps; a repeated request is counted once; 0 or 11 are refused';
end $$;

do $$ declare r record; begin
  select * into r from public.redeem_reward(current_setting('t.pass')::uuid, gen_random_uuid());
  assert r.result = 'not_enough' and r.stamps = 1, 'no reward before the card is full';
  select * into r from public.add_stamps(current_setting('t.pass')::uuid, 5, gen_random_uuid());
  assert r.result = 'added' and r.stamps = 6, 'extra stamps beyond a full card are kept';
  perform set_config('t.visit5', r.visit_id::text, false);
  select * into r from public.redeem_reward(current_setting('t.pass')::uuid, '22222222-0000-0000-0000-000000000001');
  assert r.result = 'redeemed' and r.stamps = 2, 'reward uses 4 stamps, keeps the 2 extra';
  select * into r from public.redeem_reward(current_setting('t.pass')::uuid, '22222222-0000-0000-0000-000000000001');
  assert r.result = 'duplicate' and r.stamps = 2, 'same reward request twice gives one reward';
  select * into r from public.redeem_reward(current_setting('t.pass')::uuid, gen_random_uuid());
  assert r.result = 'not_enough';
  assert (select rewards_redeemed from public.find_card(p_serial => current_setting('t.serial'))) = 1;
  raise notice 'PASS  a full card gives one reward; extra stamps carry over; no double reward';
end $$;

do $$ declare r record; v uuid; begin
  -- The 5-stamp visit was followed by a reward: too late to undo it.
  select * into r from public.undo_visit(current_setting('t.visit5')::uuid);
  assert r.result = 'too_late' and r.stamps = 2, 'stamps already used for a reward cannot be undone';

  select visit_id into v from public.add_stamps(current_setting('t.pass')::uuid, 1, gen_random_uuid());
  perform set_config('t.visit', v::text, false);
  select * into r from public.undo_visit(v);
  assert r.result = 'undone' and r.stamps = 2, 'a mistake is undone';
  select * into r from public.undo_visit(v);
  assert r.result = 'not_found', 'undone visit is gone';

  select visit_id into v from public.add_stamps(current_setting('t.pass')::uuid, 1, gen_random_uuid());
  perform set_config('t.visit', v::text, false);
  raise notice 'PASS  undo works for a recent mistake, not for stamps already used';
end $$;
reset role;

-- An old visit (11 minutes ago) can no longer be undone.
select set_config('request.jwt.claims', '', false) \gset
update public.visits set created_at = now() - interval '11 minutes' where id = current_setting('t.visit')::uuid;
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ begin
  assert (select result from public.undo_visit(current_setting('t.visit')::uuid)) = 'too_late';
  raise notice 'PASS  undo is limited to 10 minutes';
end $$;

-- Another business cannot touch this card.
select pg_temp.as_user('0d000000-0000-0000-0000-000000000004') \gset
do $$ begin
  assert (select result from public.add_stamps(current_setting('t.pass')::uuid, 1, gen_random_uuid())) = 'not_found';
  assert (select result from public.redeem_reward(current_setting('t.pass')::uuid, gen_random_uuid())) = 'not_found';
  assert (select result from public.undo_visit(current_setting('t.visit')::uuid)) = 'not_found';
  raise notice 'PASS  another business cannot add stamps, give rewards or undo';
end $$;

-- Staff still cannot write the tables directly.
select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ declare n integer; begin
  update public.passes set stamps = 99 where id = current_setting('t.pass')::uuid;
  get diagnostics n = row_count;
  assert n = 0, 'staff must not edit cards directly';
  begin
    insert into public.visits (merchant_id, pass_id) values (current_setting('t.m')::uuid, current_setting('t.pass')::uuid);
    raise exception 'FAIL: staff inserted a visit directly';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  stamps change only through the safe functions';
end $$;
reset role;

-- Unpaid business: the counter stops working until it is paid again.
select set_config('request.jwt.claims', '', false) \gset
update public.merchants set paid_until = current_date - 1 where id = current_setting('t.m')::uuid;
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ declare r record; begin
  assert not (select business_active from public.find_card(p_serial => current_setting('t.serial')));
  select * into r from public.add_stamps(current_setting('t.pass')::uuid, 1, gen_random_uuid());
  assert r.result = 'not_active' and r.stamps = 3;
  raise notice 'PASS  unpaid business: card is shown but no stamps can be added';
end $$;
reset role;
select set_config('request.jwt.claims', '', false) \gset
update public.merchants set paid_until = current_date + 30 where id = current_setting('t.m')::uuid;


-- -----------------------------------------------------------------------------
-- Apple Wallet web service (iPhones, no login)
-- -----------------------------------------------------------------------------
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ declare v1 bigint; begin
  assert public.apple_register_device(current_setting('t.serial'), 'wrong-token-wrong-token-wrong-token', 'device-a', 'abcdef0123456789abcdef') = 'unauthorized';
  assert public.apple_register_device(current_setting('t.serial'), current_setting('t.token'), 'device-a', 'abcdef0123456789abcdef') = 'created';
  assert public.apple_register_device(current_setting('t.serial'), current_setting('t.token'), 'device-a', 'abcdef0123456789abcdef') = 'exists';
  assert public.apple_register_device(current_setting('t.serial'), current_setting('t.token'), 'bad device!', 'abcdef0123456789abcdef') = 'invalid';
  assert public.apple_register_device(current_setting('t.serial'), current_setting('t.token'), 'device-b', 'not-hex') = 'invalid';

  assert (select count(*) from public.apple_updated_serials('device-a')) = 1;
  assert (select serial_number from public.apple_updated_serials('device-a')) = current_setting('t.serial');
  select version into v1 from public.apple_updated_serials('device-a');
  assert (select count(*) from public.apple_updated_serials('device-a', v1)) = 0, 'nothing new since that version';
  assert (select count(*) from public.apple_updated_serials('unknown-device')) = 0;
  perform set_config('t.version', v1::text, false);
  raise notice 'PASS  iPhone registers with the card token; lists its cards and their versions';
end $$;
reset role;

-- A stamp makes the card "new" for the iPhone.
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
select result from public.add_stamps(current_setting('t.pass')::uuid, 1, gen_random_uuid()) \gset
reset role;
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ declare v2 bigint; begin
  select version into v2 from public.apple_updated_serials('device-a', current_setting('t.version')::bigint);
  assert v2 > current_setting('t.version')::bigint, 'a stamp gives the card a newer version';
  perform set_config('t.version', v2::text, false);
  raise notice 'PASS  after a stamp the iPhone sees the card as updated';
end $$;
reset role;

-- So does a change of the card design by the owner.
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
update public.loyalty_programs set reward_text = 'Café + croissant' where merchant_id = current_setting('t.m')::uuid;
reset role;
set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ begin
  assert (select count(*) from public.apple_updated_serials('device-a', current_setting('t.version')::bigint)) = 1,
    'a design change updates every card';
  raise notice 'PASS  after a design change the iPhone sees the card as updated';
end $$;
reset role;


-- -----------------------------------------------------------------------------
-- Sending updates
-- -----------------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000002') \gset
do $$ declare r record; begin
  select * into r from public.wallet_cards_to_update(current_setting('t.pass')::uuid);
  assert r.push_tokens = array['abcdef0123456789abcdef'] and r.stamps = 4 and r.reward_text = 'Café + croissant';
  assert r.customer_locale = 'fr' and r.serial_number = current_setting('t.serial');
  assert (select count(*) from public.wallet_cards_to_update()) = 0, 'staff cannot update every card';
  raise notice 'PASS  staff get the scanned card''s update details, not the whole list';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000004') \gset
do $$ begin
  assert (select count(*) from public.wallet_cards_to_update(current_setting('t.pass')::uuid)) = 0;
  assert public.forget_apple_push_tokens(array['abcdef0123456789abcdef']) = 0, 'other business cannot remove devices';
  raise notice 'PASS  another business gets nothing and removes nothing';
end $$;

select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
do $$ begin
  assert (select count(*) from public.wallet_cards_to_update()) = 1, 'owner: every card that is in a wallet';
  assert public.forget_apple_push_tokens(array['abcdef0123456789abcdef']) = 1;
  assert (select count(*) from public.wallet_cards_to_update()) = 0, 'no wallet left for that card';
  raise notice 'PASS  owner lists cards to update; dead Apple devices are removed';
end $$;
reset role;

set role anon;
select set_config('request.jwt.claims', '', false) \gset
do $$ begin
  assert not public.set_google_object_id(current_setting('t.serial'), 'wrong-token-wrong-token-wrong-token', '3388000000012345678.card-x');
  assert not public.set_google_object_id(current_setting('t.serial'), current_setting('t.token'), 'not an id');
  assert public.set_google_object_id(current_setting('t.serial'), current_setting('t.token'), '3388000000012345678.card-x');
  assert not public.apple_unregister_device(current_setting('t.serial'), 'wrong-token-wrong-token-wrong-token', 'device-a');
  assert public.apple_unregister_device(current_setting('t.serial'), current_setting('t.token'), 'device-a');
  assert not has_function_privilege('anon', 'public.add_stamps(uuid, integer, uuid)', 'execute'),
    'visitors cannot call staff functions';
  assert not has_function_privilege('anon', 'public.find_card(text, text, text)', 'execute');
  raise notice 'PASS  Google card id is saved only with the card token; visitors cannot use staff functions';
end $$;
reset role;

set role authenticated;
select pg_temp.as_user('0d000000-0000-0000-0000-000000000001') \gset
do $$ begin
  assert (select google_object_id from public.wallet_cards_to_update()) = '3388000000012345678.card-x',
    'a card in Google Wallet is updated too';
  raise notice 'PASS  cards in Google Wallet are part of the updates';
end $$;
reset role;

\echo 'ALL PHASE 3 CHECKS PASSED'
