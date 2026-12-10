-- =============================================================================
-- PHASE 3: staff, scanning, stamps, rewards, and live wallet card updates
--
--   Team         staff_invites table, accept_staff_invite(), team_members()
--   Counter      find_card(), add_stamps(), redeem_reward(), undo_visit()
--   Apple Wallet apple_register_device(), apple_unregister_device(),
--                apple_updated_serials()   (called by iPhones, no login)
--   Updates      wallet_cards_to_update(), forget_apple_push_tokens(),
--                set_google_object_id()
--
-- As in Phase 2, every function checks who is asking and returns only what
-- that person may see. Staff still cannot read the customer list: they only
-- find ONE card by its QR code, card number or the customer's phone number.
--
-- Run this in the Supabase SQL Editor AFTER the two earlier files.
-- It only adds things; it changes no existing data.
-- =============================================================================


-- =============================================================================
-- 1. SMALL TABLE CHANGES
-- =============================================================================

-- A visit can give more than one stamp (e.g. two coffees). One row per visit.
alter table public.visits
  add column stamps smallint not null default 1 check (stamps between 1 and 10),
  -- Random id sent by the scan screen: if the same tap arrives twice (bad
  -- network, double tap), the stamp is only added once.
  add column request_id uuid unique;
comment on table public.visits is 'One row per visit where staff added stamps (stamps = how many).';

alter table public.reward_redemptions
  add column stamps_used smallint check (stamps_used between 2 and 20),
  add column request_id uuid unique;

-- A sane upper limit, so a typo can never create a huge number.
alter table public.passes
  add constraint passes_stamps_max check (stamps <= 999);

-- Finding a device's registrations by push token (to remove dead ones).
create index if not exists apple_device_registrations_token_idx
  on public.apple_device_registrations (push_token);


-- =============================================================================
-- 2. HELPERS
-- =============================================================================

-- Can the business use the app right now? Active, and paid (or in its trial).
create function private.is_active(p_merchant public.merchants)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_merchant.status = 'active'
     and p_merchant.paid_until >= (now() at time zone p_merchant.timezone)::date;
$$;

-- "Version" of a card for Apple: changes whenever the card's stamps, the
-- business (name, logo, color) or the loyalty rule change. Microseconds
-- since 1970, so it is an exact, ever-growing number.
create function private.card_version(p_pass public.passes)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select (extract(epoch from greatest(p_pass.updated_at, m.updated_at, p.updated_at)) * 1000000)::bigint
  from public.merchants m, public.loyalty_programs p
  where m.id = p_pass.merchant_id and p.id = p_pass.program_id;
$$;

revoke all on function private.is_active(public.merchants) from public;
revoke all on function private.card_version(public.passes) from public;
grant execute on function private.is_active(public.merchants) to authenticated, service_role;
grant execute on function private.card_version(public.passes) to authenticated, service_role;


-- =============================================================================
-- 3. TEAM: the owner invites staff by email. When that person logs in with
--    that email (the normal login link), they join the business as staff.
-- =============================================================================

create table public.staff_invites (
  id            uuid primary key default gen_random_uuid(),
  merchant_id   uuid not null references public.merchants (id) on delete cascade,
  email         text not null
                  check (char_length(email) <= 254
                         and email = lower(btrim(email))
                         and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  display_name  text check (char_length(btrim(display_name)) between 1 and 60),
  invited_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (merchant_id, email)
);
create index staff_invites_email_idx on public.staff_invites (email);

-- At most 20 waiting invitations per business (stops accidental floods).
create function private.limit_staff_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.staff_invites where merchant_id = new.merchant_id) >= 20 then
    raise exception 'Too many pending invitations' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_staff_invites() from public;

create trigger limit_staff_invites before insert on public.staff_invites
  for each row execute function private.limit_staff_invites();

alter table public.staff_invites enable row level security;

create policy "owners manage their invitations" on public.staff_invites
  for all to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()))
  with check (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

grant select, insert, update, delete on public.staff_invites to authenticated, service_role;


-- The team of the owner's business, with each person's login email
-- (emails live in Supabase's auth.users table, which owners cannot read).
create function public.team_members()
returns table (user_id uuid, role public.merchant_role, display_name text, email text,
               joined_at timestamptz, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select mu.user_id, mu.role, mu.display_name, u.email::text, mu.created_at,
         mu.user_id = (select auth.uid())
  from public.merchant_users mu
  join auth.users u on u.id = mu.user_id
  where mu.merchant_id in (select private.my_owned_merchant_ids())
  order by mu.role, mu.created_at;
$$;


-- Called after login by someone who has no business yet.
--   'joined'  -> they were invited and are now staff
--   'member'  -> they already belong to a business (nothing changed)
--   'none'    -> no invitation for their (confirmed) email
create function public.accept_staff_invite()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id  uuid := (select auth.uid());
  v_email    text;
  v_invite   public.staff_invites;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = '28000';
  end if;

  if exists (select 1 from public.merchant_users where user_id = v_user_id) then
    return 'member';
  end if;

  -- Only a confirmed email counts: the login link proves the person owns it.
  select lower(email) into v_email
  from auth.users
  where id = v_user_id and email_confirmed_at is not null;
  if v_email is null then
    return 'none';
  end if;

  select * into v_invite
  from public.staff_invites
  where email = v_email
  order by created_at desc
  limit 1;
  if not found then
    return 'none';
  end if;

  insert into public.merchant_users (merchant_id, user_id, role, display_name)
  values (v_invite.merchant_id, v_user_id, 'staff', v_invite.display_name);

  delete from public.staff_invites where merchant_id = v_invite.merchant_id and email = v_email;
  return 'joined';
end;
$$;


-- =============================================================================
-- 4. AT THE COUNTER (owner and staff)
-- =============================================================================

-- Find ONE card of the logged-in person's business. Give exactly one of:
--   p_serial       the code inside the QR (32 characters)
--   p_card_number  the 8 characters printed under the QR ("0A1B-2C3D" -> "0a1b2c3d")
--   p_phone        the customer's phone, international format (+212612345678)
-- Returns at most 2 rows; 2 rows means "not sure which one" (ask for the phone).
create function public.find_card(
  p_serial       text default null,
  p_card_number  text default null,
  p_phone        text default null
)
returns table (
  pass_id           uuid,
  serial_number     text,
  customer_name     text,
  phone_end         text,
  stamps            smallint,
  stamps_required   smallint,
  reward_text       text,
  rewards_redeemed  integer,
  member_since      timestamptz,
  last_visit_at     timestamptz,
  business_active   boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select ps.id, ps.serial_number, c.name, right(c.phone, 4), ps.stamps,
         p.stamps_required, p.reward_text, ps.rewards_redeemed, ps.created_at,
         (select max(v.created_at) from public.visits v where v.pass_id = ps.id),
         private.is_active(m)
  from public.passes ps
  join public.customers c on c.id = ps.customer_id
  join public.loyalty_programs p on p.id = ps.program_id
  join public.merchants m on m.id = ps.merchant_id
  where ps.merchant_id in (select private.my_merchant_ids())
    and num_nonnulls(p_serial, p_card_number, p_phone) = 1
    and (
      (p_serial ~ '^[0-9a-f]{32}$' and ps.serial_number = p_serial)
      or (p_card_number ~ '^[0-9a-f]{8}$' and ps.serial_number like p_card_number || '%')
      or (p_phone ~ '^\+[1-9][0-9]{7,14}$' and c.phone = p_phone)
    )
  order by ps.created_at
  limit 2;
$$;


-- Add 1 to 10 stamps to a card.
--   result = 'added' | 'duplicate' (this request was already done) |
--            'not_active' (business unpaid/suspended) | 'not_found'
create function public.add_stamps(p_pass_id uuid, p_count integer, p_request_id uuid)
returns table (result text, visit_id uuid, stamps smallint, stamps_required smallint)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pass      public.passes;
  v_required  smallint;
  v_visit_id  uuid;
begin
  if p_count is null or p_count not between 1 and 10 then
    raise exception 'Stamps per visit must be between 1 and 10' using errcode = '22023';
  end if;
  if p_request_id is null then
    raise exception 'Missing request id' using errcode = '22023';
  end if;

  -- "for update" locks the card: two taps at the same moment wait for each other.
  select * into v_pass
  from public.passes
  where id = p_pass_id and merchant_id in (select private.my_merchant_ids())
  for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::smallint, null::smallint;
    return;
  end if;

  select lp.stamps_required into v_required from public.loyalty_programs lp where lp.id = v_pass.program_id;

  select v.id into v_visit_id from public.visits v where v.request_id = p_request_id and v.pass_id = v_pass.id;
  if found then
    return query select 'duplicate'::text, v_visit_id, v_pass.stamps, v_required;
    return;
  end if;

  if not private.is_active((select m from public.merchants m where m.id = v_pass.merchant_id)) then
    return query select 'not_active'::text, null::uuid, v_pass.stamps, v_required;
    return;
  end if;

  insert into public.visits (merchant_id, pass_id, staff_user_id, stamps, request_id)
  values (v_pass.merchant_id, v_pass.id, (select auth.uid()), p_count, p_request_id)
  returning id into v_visit_id;

  update public.passes ps set stamps = ps.stamps + p_count
  where ps.id = v_pass.id
  returning ps.stamps into v_pass.stamps;

  return query select 'added'::text, v_visit_id, v_pass.stamps, v_required;
end;
$$;


-- Give the reward: uses one full card of stamps (extra stamps are kept).
--   result = 'redeemed' | 'duplicate' | 'not_enough' | 'not_active' | 'not_found'
create function public.redeem_reward(p_pass_id uuid, p_request_id uuid)
returns table (result text, redemption_id uuid, stamps smallint, stamps_required smallint)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pass           public.passes;
  v_required       smallint;
  v_redemption_id  uuid;
begin
  if p_request_id is null then
    raise exception 'Missing request id' using errcode = '22023';
  end if;

  select * into v_pass
  from public.passes
  where id = p_pass_id and merchant_id in (select private.my_merchant_ids())
  for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::smallint, null::smallint;
    return;
  end if;

  select lp.stamps_required into v_required from public.loyalty_programs lp where lp.id = v_pass.program_id;

  select r.id into v_redemption_id
  from public.reward_redemptions r
  where r.request_id = p_request_id and r.pass_id = v_pass.id;
  if found then
    return query select 'duplicate'::text, v_redemption_id, v_pass.stamps, v_required;
    return;
  end if;

  if not private.is_active((select m from public.merchants m where m.id = v_pass.merchant_id)) then
    return query select 'not_active'::text, null::uuid, v_pass.stamps, v_required;
    return;
  end if;

  if v_pass.stamps < v_required then
    return query select 'not_enough'::text, null::uuid, v_pass.stamps, v_required;
    return;
  end if;

  insert into public.reward_redemptions (merchant_id, pass_id, staff_user_id, stamps_used, request_id)
  values (v_pass.merchant_id, v_pass.id, (select auth.uid()), v_required, p_request_id)
  returning id into v_redemption_id;

  update public.passes ps
  set stamps = ps.stamps - v_required, rewards_redeemed = ps.rewards_redeemed + 1
  where ps.id = v_pass.id
  returning ps.stamps into v_pass.stamps;

  return query select 'redeemed'::text, v_redemption_id, v_pass.stamps, v_required;
end;
$$;


-- Undo a visit added by mistake: within 10 minutes, by the same person (or
-- the owner), and only if those stamps were not used for a reward since.
--   result = 'undone' | 'too_late' | 'not_found'
create function public.undo_visit(p_visit_id uuid)
returns table (result text, stamps smallint, stamps_required smallint)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_visit     public.visits;
  v_pass      public.passes;
  v_required  smallint;
begin
  select * into v_visit
  from public.visits
  where id = p_visit_id and merchant_id in (select private.my_merchant_ids());
  if not found then
    return query select 'not_found'::text, null::smallint, null::smallint;
    return;
  end if;

  select * into v_pass from public.passes where id = v_visit.pass_id for update;
  select lp.stamps_required into v_required from public.loyalty_programs lp where lp.id = v_pass.program_id;

  if v_visit.created_at < now() - interval '10 minutes'
     or (v_visit.staff_user_id is distinct from (select auth.uid())
         and v_visit.merchant_id not in (select private.my_owned_merchant_ids()))
     or v_pass.stamps < v_visit.stamps
     or exists (select 1 from public.reward_redemptions r
                where r.pass_id = v_pass.id and r.created_at >= v_visit.created_at) then
    return query select 'too_late'::text, v_pass.stamps, v_required;
    return;
  end if;

  delete from public.visits where id = v_visit.id;
  update public.passes ps set stamps = ps.stamps - v_visit.stamps
  where ps.id = v_pass.id
  returning ps.stamps into v_pass.stamps;

  return query select 'undone'::text, v_pass.stamps, v_required;
end;
$$;


-- =============================================================================
-- 5. APPLE WALLET WEB SERVICE
--    iPhones call these (through our /api/passkit routes) to ask for updates.
--    They prove they hold the card with its secret token, as Apple requires.
-- =============================================================================

-- 'created' | 'exists' | 'unauthorized' (wrong card or token) | 'invalid' (bad data / too many devices)
create function public.apple_register_device(
  p_serial      text,
  p_token       text,
  p_device_id   text,
  p_push_token  text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pass_id  uuid;
  v_created  boolean;
begin
  select id into v_pass_id
  from public.passes
  where serial_number = p_serial and auth_token = p_token and char_length(p_token) >= 32;
  if v_pass_id is null then
    return 'unauthorized';
  end if;

  if p_device_id !~ '^[A-Za-z0-9._-]{1,128}$' or p_push_token !~ '^[A-Fa-f0-9]{16,200}$' then
    return 'invalid';
  end if;

  -- One card on more than 10 devices is not normal use.
  if (select count(*) from public.apple_device_registrations
      where pass_id = v_pass_id and device_library_id <> p_device_id) >= 10 then
    return 'invalid';
  end if;

  insert into public.apple_device_registrations (device_library_id, pass_id, push_token)
  values (p_device_id, v_pass_id, p_push_token)
  on conflict (device_library_id, pass_id) do update set push_token = excluded.push_token
  returning (xmax = 0) into v_created;

  -- A device has one push token: keep its other cards up to date too.
  update public.apple_device_registrations
  set push_token = p_push_token
  where device_library_id = p_device_id and push_token <> p_push_token;

  return case when v_created then 'created' else 'exists' end;
end;
$$;

-- true if the card + token were right (the device is then removed for that card).
create function public.apple_unregister_device(p_serial text, p_token text, p_device_id text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pass_id  uuid;
begin
  select id into v_pass_id
  from public.passes
  where serial_number = p_serial and auth_token = p_token and char_length(p_token) >= 32;
  if v_pass_id is null then
    return false;
  end if;
  delete from public.apple_device_registrations
  where device_library_id = p_device_id and pass_id = v_pass_id;
  return true;
end;
$$;

-- Cards on this device that changed after p_since (null = all of them).
-- The device library id is a random secret the iPhone made up.
create function public.apple_updated_serials(p_device_id text, p_since bigint default null)
returns table (serial_number text, version bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select serial_number, version
  from (
    select ps.serial_number, private.card_version(ps) as version
    from public.apple_device_registrations r
    join public.passes ps on ps.id = r.pass_id
    where r.device_library_id = p_device_id
  ) cards
  where p_since is null or version > p_since;
$$;


-- =============================================================================
-- 6. SENDING UPDATES TO WALLET CARDS (server side, after a stamp or an edit)
-- =============================================================================

-- Everything needed to rebuild cards and tell Apple / Google about them.
--   p_pass_id given -> that one card (owner or staff of its business)
--   p_pass_id null  -> every card of the owner's business that is in a wallet
create function public.wallet_cards_to_update(p_pass_id uuid default null)
returns table (
  pass_id           uuid,
  push_tokens       text[],
  google_object_id  text,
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
  select ps.id,
         coalesce((select array_agg(distinct r.push_token)
                   from public.apple_device_registrations r where r.pass_id = ps.id), '{}'),
         ps.google_object_id,
         ps.serial_number, ps.stamps, ps.rewards_redeemed, ps.last_message, ps.updated_at,
         c.name, c.locale,
         m.id, m.name, m.slug, m.category, m.logo_url, m.brand_color, m.city, m.phone,
         p.card_title, p.stamps_required, p.reward_text
  from public.passes ps
  join public.customers c on c.id = ps.customer_id
  join public.merchants m on m.id = ps.merchant_id
  join public.loyalty_programs p on p.id = ps.program_id
  where (p_pass_id is not null
         and ps.id = p_pass_id
         and ps.merchant_id in (select private.my_merchant_ids()))
     or (p_pass_id is null
         and ps.merchant_id in (select private.my_owned_merchant_ids())
         and (ps.google_object_id is not null
              or exists (select 1 from public.apple_device_registrations r where r.pass_id = ps.id)));
$$;

-- Apple said these push tokens are dead (app deleted, card removed...): forget them.
create function public.forget_apple_push_tokens(p_tokens text[])
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with removed as (
    delete from public.apple_device_registrations r
    using public.passes ps
    where r.pass_id = ps.id
      and ps.merchant_id in (select private.my_merchant_ids())
      and r.push_token = any (p_tokens)
    returning 1
  )
  select count(*)::integer from removed;
$$;

-- Remembers that this card was offered to Google Wallet (so stamps update it there).
-- Called from the customer's browser (card serial + secret token).
create function public.set_google_object_id(p_serial text, p_token text, p_object_id text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_object_id !~ '^[0-9]{10,25}\.[A-Za-z0-9._-]{1,150}$' then
    return false;
  end if;
  update public.passes
  set google_object_id = p_object_id
  where serial_number = p_serial
    and auth_token = p_token
    and char_length(p_token) >= 32
    and google_object_id is distinct from p_object_id;
  return found;
end;
$$;


-- =============================================================================
-- 7. WHO MAY CALL WHAT
-- =============================================================================

-- Supabase lets visitors (anon) call new functions by default: take that back
-- for everything that needs a login.
revoke all on function public.team_members() from public, anon;
revoke all on function public.accept_staff_invite() from public, anon;
revoke all on function public.find_card(text, text, text) from public, anon;
revoke all on function public.add_stamps(uuid, integer, uuid) from public, anon;
revoke all on function public.redeem_reward(uuid, uuid) from public, anon;
revoke all on function public.undo_visit(uuid) from public, anon;
revoke all on function public.wallet_cards_to_update(uuid) from public, anon;
revoke all on function public.forget_apple_push_tokens(text[]) from public, anon;
revoke all on function public.apple_register_device(text, text, text, text) from public;
revoke all on function public.apple_unregister_device(text, text, text) from public;
revoke all on function public.apple_updated_serials(text, bigint) from public;
revoke all on function public.set_google_object_id(text, text, text) from public;

-- Logged-in owners and staff (each function checks the business itself).
grant execute on function public.team_members() to authenticated, service_role;
grant execute on function public.accept_staff_invite() to authenticated, service_role;
grant execute on function public.find_card(text, text, text) to authenticated, service_role;
grant execute on function public.add_stamps(uuid, integer, uuid) to authenticated, service_role;
grant execute on function public.redeem_reward(uuid, uuid) to authenticated, service_role;
grant execute on function public.undo_visit(uuid) to authenticated, service_role;
grant execute on function public.wallet_cards_to_update(uuid) to authenticated, service_role;
grant execute on function public.forget_apple_push_tokens(text[]) to authenticated, service_role;

-- iPhones and customers' browsers (no login): they prove themselves with the
-- card's secret token or the device's own random id.
grant execute on function public.apple_register_device(text, text, text, text) to anon, authenticated, service_role;
grant execute on function public.apple_unregister_device(text, text, text) to anon, authenticated, service_role;
grant execute on function public.apple_updated_serials(text, bigint) to anon, authenticated, service_role;
grant execute on function public.set_google_object_id(text, text, text) to anon, authenticated, service_role;
