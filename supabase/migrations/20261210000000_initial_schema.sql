-- =============================================================================
--  Initial schema: businesses, loyalty cards, visits, campaigns, billing
--
--  How this file is organised:
--    1. Building blocks: schemas, lists of allowed values, helper functions
--    2. Tables
--    3. Helper functions that answer "who is the logged-in user?"
--    4. Security rules (Row Level Security, RLS: "who can see which rows")
--    5. Onboarding function (creates a business in one safe step)
--    6. Logo storage bucket
--
--  Main rule: RLS is switched ON for every table. Anything that no policy
--  allows is denied. The server uses the secret service-role key, which skips
--  RLS, ONLY for: the public customer page, the Apple/Google wallet web
--  services, and scheduled jobs (cron). The browser never gets that key.
-- =============================================================================


-- =============================================================================
-- 1. BUILDING BLOCKS
-- =============================================================================

-- Helper functions live in a "private" schema that is NOT exposed through the
-- Supabase API, so nobody can call them directly from the browser.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- gen_random_bytes() for unguessable card serial numbers and tokens.
-- (Already installed on Supabase; this line is a no-op there.)
create extension if not exists pgcrypto with schema extensions;

-- Fixed lists of allowed values.
create type public.merchant_role   as enum ('owner', 'staff');
create type public.merchant_status as enum ('active', 'suspended');
create type public.plan_code       as enum ('trial', 'starter', 'pro');
create type public.campaign_type   as enum ('manual', 'birthday', 'slow_day');
-- manual:    draft -> scheduled -> sent  (or cancelled)
-- automatic: active <-> paused           (birthday, slow_day)
create type public.campaign_status as enum ('draft', 'scheduled', 'active', 'paused', 'sent', 'cancelled');
create type public.send_status     as enum ('sending', 'sent', 'failed');
-- 'online' is for a future payment provider (for example CMI).
create type public.payment_method  as enum ('bank_transfer', 'cash', 'online');

-- Business web addresses (/{slug}) must not collide with the app's own pages.
create function private.is_reserved_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_slug = any (array[
    'admin', 'api', 'app', 'auth', 'login', 'logout', 'signup', 'register',
    'onboarding', 'dashboard', 'scan', 'settings', 'account', 'billing',
    'pricing', 'help', 'support', 'terms', 'privacy', 'legal', 'about',
    'contact', 'blog', 'www', 'static', 'public', 'assets', 'images', 'fonts',
    'ar', 'fr', 'en', 'wallet', 'pass', 'passes', 'apple', 'google', 'cron', 'v1'
  ]);
$$;

-- Keeps every "updated_at" column correct automatically.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- =============================================================================
-- 2. TABLES
-- =============================================================================

-- A business that uses the platform (salon, café, shop...).
create table public.merchants (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (char_length(btrim(name)) between 2 and 80),
  -- Public address: yoursite.ma/{slug}. Lowercase letters, digits, dashes.
  slug                text not null unique
                        check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
                               and not private.is_reserved_slug(slug)),
  category            text not null
                        check (category in ('beauty_salon', 'barbershop', 'cafe', 'restaurant',
                                            'bakery', 'clothing', 'other')),
  logo_url            text,
  brand_color         text not null default '#0F766E' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  city                text check (char_length(city) <= 60),
  phone               text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  default_locale      text not null default 'ar' check (default_locale in ('ar', 'fr')),
  timezone            text not null default 'Africa/Casablanca',
  -- Phase 5: used for the "estimated extra revenue" card.
  average_ticket_mad  numeric(10, 2) check (average_ticket_mad >= 0),
  -- Billing (Phase 6). Only the super admin can change these 3 (see trigger below).
  plan                public.plan_code not null default 'trial',
  status              public.merchant_status not null default 'active',
  paid_until          date not null default (current_date + 14),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Who can log in to a business, and with which role.
create table public.merchant_users (
  merchant_id   uuid not null references public.merchants (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          public.merchant_role not null,
  display_name  text check (char_length(display_name) <= 60),
  created_at    timestamptz not null default now(),
  primary key (merchant_id, user_id),
  -- For now, one login belongs to exactly one business (keeps the app simple).
  -- Drop this line later to allow one person to manage several businesses.
  unique (user_id)
);
create index merchant_users_user_idx on public.merchant_users (user_id);

-- Super admins (you). Add yourself once by hand; see the README.
create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- The loyalty rule and card text, e.g. "10 stamps = free brushing".
create table public.loyalty_programs (
  id               uuid primary key default gen_random_uuid(),
  merchant_id      uuid not null references public.merchants (id) on delete cascade,
  card_title       text not null check (char_length(btrim(card_title)) between 1 and 40),
  stamps_required  smallint not null default 10 check (stamps_required between 2 and 20),
  reward_text      text not null check (char_length(btrim(reward_text)) between 1 and 80),
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, merchant_id)   -- lets other tables prove they point at the same business
);
-- Only one active program per business at a time.
create unique index loyalty_programs_one_active_idx
  on public.loyalty_programs (merchant_id) where active;

-- A business's customer. No login; identified by phone within that business.
create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  merchant_id  uuid not null references public.merchants (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  -- Stored in international format, e.g. +212612345678
  phone        text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- Birthday without the year: less personal data, and all we need.
  birth_day    smallint check (birth_day between 1 and 31),
  birth_month  smallint check (birth_month between 1 and 12),
  locale       text not null default 'ar' check (locale in ('ar', 'fr')),
  -- When the customer accepted the terms on the sign-up page (Morocco law 09-08).
  consent_at   timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check ((birth_day is null) = (birth_month is null)),
  unique (merchant_id, phone),
  unique (id, merchant_id)
);
create index customers_birthday_idx
  on public.customers (merchant_id, birth_month, birth_day) where birth_month is not null;

-- The customer's loyalty card. ONE card per customer per program. The same
-- card can be in Apple Wallet, Google Wallet, or both; the stamp count is
-- stored only here, so both wallets always show the same number.
create table public.passes (
  id                uuid primary key default gen_random_uuid(),
  merchant_id       uuid not null,
  customer_id       uuid not null,
  program_id        uuid not null,
  -- Random and unguessable. Printed in the card's QR code, which staff scan.
  serial_number     text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  -- Secret that Apple devices send back to our web service to prove who they are.
  auth_token        text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  stamps            smallint not null default 0 check (stamps >= 0),
  rewards_redeemed  integer not null default 0 check (rewards_redeemed >= 0),
  -- Latest campaign message shown on the card (Phase 4).
  last_message      text check (char_length(last_message) <= 200),
  last_message_at   timestamptz,
  -- Set when we create the Google Wallet object for this card.
  google_object_id  text unique,
  created_at        timestamptz not null default now(),
  -- Apple asks "what changed since X?" using this column.
  updated_at        timestamptz not null default now(),
  unique (customer_id, program_id),
  unique (id, merchant_id),
  -- These two make it impossible for a card to mix data from two businesses.
  -- (Programs are never deleted on their own, only switched off; they are
  -- deleted only when the whole business is deleted.)
  foreign key (customer_id, merchant_id) references public.customers (id, merchant_id) on delete cascade,
  foreign key (program_id, merchant_id) references public.loyalty_programs (id, merchant_id) on delete cascade
);
create index passes_merchant_idx on public.passes (merchant_id);
create index passes_program_idx on public.passes (program_id);

-- One row per stamp added by staff.
create table public.visits (
  id             uuid primary key default gen_random_uuid(),
  merchant_id    uuid not null,
  pass_id        uuid not null,
  staff_user_id  uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  foreign key (pass_id, merchant_id) references public.passes (id, merchant_id) on delete cascade
);
create index visits_merchant_created_idx on public.visits (merchant_id, created_at desc);
create index visits_pass_created_idx on public.visits (pass_id, created_at desc);

-- One row each time a reward is given (feeds the "rewards given" stat).
create table public.reward_redemptions (
  id             uuid primary key default gen_random_uuid(),
  merchant_id    uuid not null,
  pass_id        uuid not null,
  staff_user_id  uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  foreign key (pass_id, merchant_id) references public.passes (id, merchant_id) on delete cascade
);
create index reward_redemptions_merchant_created_idx
  on public.reward_redemptions (merchant_id, created_at desc);
create index reward_redemptions_pass_idx on public.reward_redemptions (pass_id);

-- A campaign is the plan ("every Tuesday at 15:00 send X").
create table public.campaigns (
  id            uuid primary key default gen_random_uuid(),
  merchant_id   uuid not null references public.merchants (id) on delete cascade,
  type          public.campaign_type not null,
  title         text not null check (char_length(btrim(title)) between 1 and 60),
  message       text not null check (char_length(btrim(message)) between 1 and 200),
  status        public.campaign_status not null default 'draft',
  -- manual: when to send (empty = send now)
  scheduled_at  timestamptz,
  -- slow_day: ISO weekdays, 1 = Monday ... 7 = Sunday
  weekdays      smallint[],
  -- birthday / slow_day: hour of the day in the business's timezone
  send_hour     smallint check (send_hour between 0 and 23),
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, merchant_id),
  check (type <> 'slow_day' or (
    send_hour is not null
    and weekdays is not null
    and cardinality(weekdays) between 1 and 7
    and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  )),
  check (type <> 'birthday' or send_hour is not null)
);
create index campaigns_merchant_idx on public.campaigns (merchant_id, created_at desc);
-- One birthday automation per business is enough.
create unique index campaigns_one_birthday_idx
  on public.campaigns (merchant_id) where type = 'birthday';

-- A campaign send is each time a campaign actually went out
-- (this is the campaign history, with the number of recipients).
create table public.campaign_sends (
  id                uuid primary key default gen_random_uuid(),
  campaign_id       uuid not null,
  merchant_id       uuid not null,
  -- Local date of the send. Unique per campaign, so if the scheduled job runs
  -- twice on the same day, customers are NOT messaged twice.
  run_date          date not null,
  status            public.send_status not null default 'sending',
  recipients_count  integer not null default 0 check (recipients_count >= 0),
  error             text,
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  unique (campaign_id, run_date),
  foreign key (campaign_id, merchant_id) references public.campaigns (id, merchant_id) on delete cascade
);
create index campaign_sends_merchant_idx on public.campaign_sends (merchant_id, started_at desc);

-- iPhones that installed a card and asked to receive updates (Apple web service).
-- Only the server reads or writes this table.
create table public.apple_device_registrations (
  device_library_id  text not null,
  pass_id            uuid not null references public.passes (id) on delete cascade,
  push_token         text not null,
  created_at         timestamptz not null default now(),
  primary key (device_library_id, pass_id)
);
create index apple_device_registrations_pass_idx on public.apple_device_registrations (pass_id);

-- Payments received from businesses. Manual for now (bank transfer or cash).
-- When online payment is added later, the provider fills in the same table.
create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  merchant_id   uuid not null references public.merchants (id) on delete cascade,
  amount_mad    numeric(10, 2) not null check (amount_mad >= 0),
  method        public.payment_method not null,
  period_start  date not null,
  period_end    date not null,
  provider      text,        -- later: 'cmi', ...
  reference     text,        -- transfer reference, receipt number, or provider transaction id
  note          text,
  recorded_by   uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  check (period_end >= period_start)
);
create index payments_merchant_idx on public.payments (merchant_id, period_end desc);

-- Keep updated_at fresh.
create trigger set_updated_at before update on public.merchants
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.loyalty_programs
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.customers
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.passes
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.campaigns
  for each row execute function private.set_updated_at();


-- =============================================================================
-- 3. "WHO IS THE LOGGED-IN USER?" HELPERS
--    "security definer" lets them read merchant_users / platform_admins
--    without running into those tables' own security rules.
-- =============================================================================

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins where user_id = (select auth.uid())
  );
$$;

-- Businesses the logged-in user belongs to (as owner or staff).
create function private.my_merchant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select merchant_id from public.merchant_users where user_id = (select auth.uid());
$$;

-- Businesses the logged-in user OWNS.
create function private.my_owned_merchant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select merchant_id from public.merchant_users
  where user_id = (select auth.uid()) and role = 'owner';
$$;

-- Owners may edit their business, but NOT its plan, status, paid-until date or
-- slug. Only the super admin (or the server) can change those. The slug is
-- locked because it is printed in the QR code on the counter.
create function private.protect_merchant_admin_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not private.is_platform_admin() then
    if new.plan is distinct from old.plan
       or new.status is distinct from old.status
       or new.paid_until is distinct from old.paid_until
       or new.slug is distinct from old.slug then
      raise exception 'Only the platform admin can change plan, status, paid_until or slug'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_admin_columns before update on public.merchants
  for each row execute function private.protect_merchant_admin_columns();

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;


-- =============================================================================
-- 4. ROW LEVEL SECURITY
--    Owner: sees and manages everything of their own business.
--    Staff: sees the business and its card settings only. Customer data reaches
--           staff only through the scan screen (Phase 3, via a safe function),
--           so staff cannot export the customer list.
--    Super admin: sees everything.
--    Not logged in: sees nothing (the public page goes through the server).
-- =============================================================================

alter table public.merchants                  enable row level security;
alter table public.merchant_users             enable row level security;
alter table public.platform_admins            enable row level security;
alter table public.loyalty_programs           enable row level security;
alter table public.customers                  enable row level security;
alter table public.passes                     enable row level security;
alter table public.visits                     enable row level security;
alter table public.reward_redemptions         enable row level security;
alter table public.campaigns                  enable row level security;
alter table public.campaign_sends             enable row level security;
alter table public.apple_device_registrations enable row level security;  -- no policies: server only
alter table public.payments                   enable row level security;

-- merchants ------------------------------------------------------------------
-- (No insert policy: businesses are created through create_merchant() below.)
create policy "members view their business" on public.merchants
  for select to authenticated
  using (id in (select private.my_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners edit their business" on public.merchants
  for update to authenticated
  using (id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()))
  with check (id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "admin deletes businesses" on public.merchants
  for delete to authenticated
  using ((select private.is_platform_admin()));

-- merchant_users ---------------------------------------------------------------
-- (Staff are added by the server when the owner invites them.)
create policy "members view their team" on public.merchant_users
  for select to authenticated
  using (merchant_id in (select private.my_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners edit their team, not themselves" on public.merchant_users
  for update to authenticated
  using ((merchant_id in (select private.my_owned_merchant_ids()) and user_id <> (select auth.uid()))
         or (select private.is_platform_admin()))
  with check ((merchant_id in (select private.my_owned_merchant_ids()) and user_id <> (select auth.uid()))
              or (select private.is_platform_admin()));

create policy "owners remove team members, not themselves" on public.merchant_users
  for delete to authenticated
  using ((merchant_id in (select private.my_owned_merchant_ids()) and user_id <> (select auth.uid()))
         or (select private.is_platform_admin()));

-- platform_admins ----------------------------------------------------------------
create policy "admins see their own admin row" on public.platform_admins
  for select to authenticated
  using (user_id = (select auth.uid()));

-- loyalty_programs ---------------------------------------------------------------
create policy "members view programs" on public.loyalty_programs
  for select to authenticated
  using (merchant_id in (select private.my_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners create programs" on public.loyalty_programs
  for insert to authenticated
  with check (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners edit programs" on public.loyalty_programs
  for update to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()))
  with check (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

-- customers ----------------------------------------------------------------------
-- (Customers are created by the server from the public sign-up page.)
create policy "owners view customers" on public.customers
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners edit customers" on public.customers
  for update to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()))
  with check (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners delete customers" on public.customers
  for delete to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

-- passes, visits, reward_redemptions, campaign_sends: read-only for owners -------
-- (Stamps and rewards change only through safe server-side functions, Phase 3.)
create policy "owners view passes" on public.passes
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners view visits" on public.visits
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners view redemptions" on public.reward_redemptions
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "owners view campaign history" on public.campaign_sends
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

-- campaigns ----------------------------------------------------------------------
create policy "owners manage campaigns" on public.campaigns
  for all to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()))
  with check (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

-- payments -----------------------------------------------------------------------
create policy "owners view their payments" on public.payments
  for select to authenticated
  using (merchant_id in (select private.my_owned_merchant_ids()) or (select private.is_platform_admin()));

create policy "admin records payments" on public.payments
  for insert to authenticated
  with check ((select private.is_platform_admin()));

create policy "admin edits payments" on public.payments
  for update to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));

create policy "admin deletes payments" on public.payments
  for delete to authenticated
  using ((select private.is_platform_admin()));


-- =============================================================================
-- 5. ONBOARDING: create a business + owner + loyalty program in one step.
--    All three are saved together or not at all. The caller cannot choose
--    plan/status/paid_until; the defaults (14-day trial) apply.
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
  p_default_locale   text default 'ar'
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

  insert into public.merchants (name, slug, category, brand_color, city, default_locale)
  values (btrim(p_name), lower(btrim(p_slug)), p_category, p_brand_color, nullif(btrim(p_city), ''), p_default_locale)
  returning id into v_merchant_id;

  insert into public.merchant_users (merchant_id, user_id, role)
  values (v_merchant_id, v_user_id, 'owner');

  insert into public.loyalty_programs (merchant_id, card_title, stamps_required, reward_text)
  values (v_merchant_id, btrim(p_card_title), p_stamps_required, btrim(p_reward_text));

  return v_merchant_id;
end;
$$;

revoke execute on function public.create_merchant(text, text, text, text, text, text, integer, text, text)
  from public, anon;
grant execute on function public.create_merchant(text, text, text, text, text, text, integer, text, text)
  to authenticated;

-- Lets the onboarding form say "this address is free / taken" while typing.
-- Only answers yes/no; business addresses are public anyway.
create function public.is_slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
     and not private.is_reserved_slug(p_slug)
     and not exists (select 1 from public.merchants where slug = p_slug);
$$;

revoke execute on function public.is_slug_available(text) from public, anon;
grant execute on function public.is_slug_available(text) to authenticated;

-- Table access for logged-in users and the server's secret key.
-- Supabase usually grants this by itself, but new projects can switch that off.
-- Writing it here makes every project behave the same. It opens no data:
-- the Row Level Security rules above still decide which rows anyone can see.
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;


-- =============================================================================
-- 6. LOGO STORAGE
--    Public bucket (logos must load on the card and the public page).
--    PNG / JPEG / WebP only, max 2 MB. SVG is refused on purpose (it can
--    contain scripts). Files go in a folder named after the business id,
--    e.g. logos/{merchant_id}/logo.png, and only that business's owner can
--    upload, replace or delete files there.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "owners read their logo folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] in (select m::text from private.my_owned_merchant_ids() as m));

create policy "owners upload to their logo folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos'
              and (storage.foldername(name))[1] in (select m::text from private.my_owned_merchant_ids() as m));

create policy "owners replace files in their logo folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] in (select m::text from private.my_owned_merchant_ids() as m))
  with check (bucket_id = 'logos'
              and (storage.foldername(name))[1] in (select m::text from private.my_owned_merchant_ids() as m));

create policy "owners delete files in their logo folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] in (select m::text from private.my_owned_merchant_ids() as m));
