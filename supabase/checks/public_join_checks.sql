-- =============================================================================
-- Phase 2 checks: the public customer page functions.
-- Runs after rls_checks.sql (scripts/check-db.sh), on the same throwaway
-- database. Never run this against your real Supabase project.
-- =============================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\echo '--- Public customer page (Phase 2)'

insert into auth.users (id, email) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'c@test');
set role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'role', 'authenticated')::text, false) \gset
select public.create_merchant('Barber Hassan', 'barber-hassan', 'barbershop', '#1D4ED8', 'Fès',
                              'Carte coupe', 6, 'Coupe gratuite') is not null as created \gset
reset role;

-- Everything below runs as a visitor who is NOT logged in.
set role anon;
select set_config('request.jwt.claims', '', false) \gset

do $$ declare r record; begin
  select * into r from public.get_public_card('barber-hassan');
  assert r.name = 'Barber Hassan' and r.stamps_required = 6 and r.reward_text = 'Coupe gratuite';
  assert r.accepting, 'new business (trial) should accept customers';
  select * into r from public.get_public_card('  Barber-Hassan ');
  assert r.name = 'Barber Hassan', 'slug lookup should ignore case and spaces';
  assert (select count(*) from public.get_public_card('no-such-shop')) = 0;
  raise notice 'PASS  visitor reads the public card design; unknown address gives nothing';
end $$;

do $$ declare r record; s text; t text; begin
  select * into r from public.join_program('barber-hassan', '  Omar ', '+212611223344', 29, 2, 'fr', true);
  assert r.result = 'created', 'join should create the card';
  assert r.card_serial ~ '^[0-9a-f]{32}$' and r.card_token ~ '^[0-9a-f]{48}$', 'serial/token format';
  perform set_config('test.serial', r.card_serial, false);
  perform set_config('test.token', r.card_token, false);

  select * into r from public.join_program('barber-hassan', 'Someone else', '+212611223344', null, null, 'ar', true);
  assert r.result = 'exists' and r.card_serial is null and r.card_token is null,
    'same phone must NOT reveal the existing card';
  raise notice 'PASS  visitor joins once; the same phone again gets "exists" and no card details';
end $$;

do $$ declare r record; begin
  select * into r from public.get_my_card(current_setting('test.serial'), current_setting('test.token'));
  assert r.customer_name = 'Omar', 'name should be trimmed';
  assert r.customer_locale = 'fr' and r.stamps = 0 and r.stamps_required = 6;
  assert r.merchant_name = 'Barber Hassan' and r.slug = 'barber-hassan';
  assert (select count(*) from public.get_my_card(current_setting('test.serial'), 'wrong-token-wrong-token-wrong-token')) = 0;
  assert (select count(*) from public.get_my_card(current_setting('test.serial'), '')) = 0;
  assert (select count(*) from public.get_my_card(current_setting('test.serial'), null)) = 0;
  raise notice 'PASS  a card opens only with its secret token';
end $$;

do $$ declare r record; begin
  begin
    perform public.join_program('barber-hassan', 'No consent', '+212611220000', null, null, 'ar', false);
    raise exception 'FAIL: joined without consent';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.join_program('barber-hassan', 'Bad phone', '0611220000', null, null, 'ar', true);
    raise exception 'FAIL: local phone format accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.join_program('barber-hassan', 'Half birthday', '+212611220001', 12, null, 'ar', true);
    raise exception 'FAIL: birthday without month accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.join_program('barber-hassan', 'Bad date', '+212611220002', 31, 2, 'ar', true);
    raise exception 'FAIL: 31 February accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.join_program('barber-hassan', '   ', '+212611220003', null, null, 'ar', true);
    raise exception 'FAIL: empty name accepted';
  exception when check_violation then null;
  end;
  select * into r from public.join_program('no-such-shop', 'X', '+212611220004', null, null, 'ar', true);
  assert r.result = 'not_found';
  raise notice 'PASS  join refuses: no consent, local phone, half or impossible birthday, empty name, unknown shop';
end $$;

do $$ declare t text; n bigint; begin
  foreach t in array array['customers', 'passes'] loop
    begin
      execute format('select count(*) from public.%I', t) into n;
      if n <> 0 then raise exception 'FAIL: anon sees % rows in %', n, t; end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    update public.passes set stamps = 99;
    if found then raise exception 'FAIL: anon changed stamps'; end if;
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS  joining does not open the tables: visitor still reads/changes nothing directly';
end $$;

-- Flood guard: 20 sign-ups per minute per business.
do $$ declare i int; r record; begin
  for i in 1..19 loop
    select * into r from public.join_program('barber-hassan', 'Bulk', '+2126000000' || lpad(i::text, 2, '0'), null, null, 'ar', true);
    assert r.result = 'created', format('bulk sign-up %s should work', i);
  end loop;
  select * into r from public.join_program('barber-hassan', 'One too many', '+212600000099', null, null, 'ar', true);
  assert r.result = 'rate_limited', 'the 21st sign-up in a minute should be refused';
  raise notice 'PASS  flood guard stops the 21st sign-up in one minute';
end $$;
reset role;

-- Unpaid business: page still shows, but nobody can join.
update public.merchants set paid_until = current_date - 1 where slug = 'barber-hassan';
set role anon;
do $$ declare r record; begin
  select * into r from public.get_public_card('barber-hassan');
  assert not r.accepting, 'unpaid business must not accept customers';
  select * into r from public.join_program('barber-hassan', 'Late', '+212611229999', null, null, 'ar', true);
  assert r.result = 'not_accepting';
  assert (select count(*) from public.get_my_card(current_setting('test.serial'), current_setting('test.token'))) = 1,
    'existing customers still see their card';
  raise notice 'PASS  unpaid business: no new customers, existing cards still open';
end $$;
reset role;

update public.merchants set paid_until = current_date + 30, status = 'suspended' where slug = 'barber-hassan';
set role anon;
do $$ begin
  assert not (select accepting from public.get_public_card('barber-hassan')), 'suspended business must not accept customers';
  raise notice 'PASS  suspended business: no new customers';
end $$;
reset role;

\echo 'ALL PUBLIC PAGE CHECKS PASSED'
