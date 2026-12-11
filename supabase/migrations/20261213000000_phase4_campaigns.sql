-- =============================================================================
-- PHASE 4: campaigns
--
--   Offers         send_offer_now(), schedule_offer(), campaign_audience()
--   Automatic      birthday message (once a day) and "slow day" messages
--                  (chosen weekdays and hour), saved in the campaigns table
--   History        campaign_sends: one row each time a message went out,
--                  with a copy of the message and how many customers got it
--   Wallet pushes  claim_campaign_push(), finish_campaign_push(),
--                  campaign_pushes_due()   (tell Apple/Google after a send)
--   Scheduler      private.campaign_tick(), run every 10 minutes by pg_cron;
--                  private.start_campaign_scheduler(site address) sets it up
--
-- How a message reaches the lock screen:
--   1. The database writes the message on each card (passes.last_message).
--      This part is instant and can't half-fail.
--   2. The website then tells Apple and Google that those cards changed.
--      The iPhone downloads the new card and shows the new message as a
--      notification; Google gets the message with "notify".
--   If step 2 is interrupted, the scheduler tries again (up to 3 times).
--
-- Run this in the Supabase SQL Editor AFTER the three earlier files.
-- It only adds things (the campaign tables have been empty until now).
-- =============================================================================


-- =============================================================================
-- 1. TABLE CHANGES
-- =============================================================================

-- campaigns -------------------------------------------------------------------
alter table public.campaigns
  -- Random id sent by the "send" button: a double tap sends only once.
  add column request_id uuid unique;

-- Messages short enough for a lock screen.
alter table public.campaigns drop constraint if exists campaigns_message_check;
alter table public.campaigns
  add constraint campaigns_message_check check (char_length(btrim(message)) between 1 and 150);

-- No notifications in the middle of the night: between 08:00 and 22:00.
alter table public.campaigns drop constraint if exists campaigns_send_hour_check;
alter table public.campaigns
  add constraint campaigns_send_hour_check check (send_hour between 8 and 22);

-- Each kind of campaign uses its own statuses:
--   manual (an offer):      scheduled -> sent, or scheduled -> cancelled
--   birthday / slow_day:    active <-> paused
alter table public.campaigns
  add constraint campaigns_status_by_type check (
    (type = 'manual' and status in ('scheduled', 'sent', 'cancelled')
                     and weekdays is null and send_hour is null
                     and (status <> 'scheduled' or scheduled_at is not null))
    or (type <> 'manual' and status in ('active', 'paused') and scheduled_at is null)
  );

create index campaigns_runner_idx on public.campaigns (type, status);


-- campaign_sends (the history) ---------------------------------------------------
-- Keep the history when a campaign is deleted: the row keeps its own copy of
-- the message, and only loses the link to the (deleted) campaign.
alter table public.campaign_sends drop constraint if exists campaign_sends_campaign_id_merchant_id_fkey;
alter table public.campaign_sends
  alter column campaign_id drop not null,
  add constraint campaign_sends_merchant_fkey
    foreign key (merchant_id) references public.merchants (id) on delete cascade,
  add constraint campaign_sends_campaign_fkey
    foreign key (campaign_id, merchant_id) references public.campaigns (id, merchant_id)
    on delete set null (campaign_id),
  -- What was sent (a copy: editing the campaign later doesn't change history).
  add column type           public.campaign_type not null,
  add column message        text not null check (char_length(message) between 1 and 200),
  -- When it was planned for (the scheduled time; the send time for "now").
  add column scheduled_for  timestamptz,
  -- Cards that were in Apple/Google Wallet when it was sent (they get a notification).
  add column wallet_count   integer not null default 0 check (wallet_count >= 0),
  -- Telling the wallets: how many tries, when the last one started, how many cards failed.
  add column push_attempts  smallint not null default 0 check (push_attempts >= 0),
  add column last_push_at   timestamptz,
  add column push_failed    integer not null default 0 check (push_failed >= 0);

comment on column public.campaign_sends.status is
  'sending = message is on the cards, wallets are being told; sent = done; failed = not sent (see error)';
comment on column public.campaign_sends.error is
  'Why it was not (fully) sent: missed, not_active, daily_limit, wallet_push_incomplete';

create index campaign_sends_sending_idx on public.campaign_sends (started_at) where status = 'sending';


-- passes ------------------------------------------------------------------------
-- The message on a card can get one invisible character at the end (see
-- deliver_campaign below), so allow 1 more than the longest message.
alter table public.passes drop constraint if exists passes_last_message_check;
alter table public.passes
  add constraint passes_last_message_check check (char_length(last_message) <= 201),
  -- Which send put the current message on this card (to tell the right wallets).
  add column last_send_id uuid references public.campaign_sends (id) on delete set null;

create index passes_last_send_idx on public.passes (last_send_id) where last_send_id is not null;


-- Scheduler settings: your website address and a random secret that proves a
-- call to /api/cron/campaigns really comes from this database. One row.
-- In the "private" schema, with no access for the app's users: only the
-- database itself (and you, in the SQL Editor) can read it.
create table private.scheduler_settings (
  id          boolean primary key default true check (id),
  site_url    text not null check (site_url ~ '^https://[^/\s]+$'),
  secret      text not null check (char_length(secret) >= 32),
  updated_at  timestamptz not null default now()
);
alter table private.scheduler_settings enable row level security;
revoke all on private.scheduler_settings from public, anon, authenticated, service_role;


-- =============================================================================
-- 2. RULES THAT PROTECT CUSTOMERS FROM TOO MANY MESSAGES
-- =============================================================================

-- At most this many offers (manual campaigns) go out per business per day.
create function private.manual_daily_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 3 $$;

create function private.manual_sends_on(p_merchant_id uuid, p_date date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.campaign_sends
  where merchant_id = p_merchant_id and type = 'manual' and run_date = p_date and status <> 'failed';
$$;

-- Limits and allowed changes, checked on every insert/update of a campaign:
--   at most 5 slow-day messages and 10 offers waiting to be sent;
--   a campaign can't change business or kind;
--   an offer that was sent or cancelled stays that way.
create function private.check_campaign_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.merchant_id <> old.merchant_id or new.type <> old.type then
      raise exception 'A campaign cannot change business or type' using errcode = '42501';
    end if;
    if old.type = 'manual' and old.status <> 'scheduled' and new.status is distinct from old.status then
      raise exception 'This offer was already sent or cancelled' using errcode = '22023';
    end if;
  end if;

  if new.type = 'slow_day' and tg_op = 'INSERT'
     and (select count(*) from public.campaigns
          where merchant_id = new.merchant_id and type = 'slow_day') >= 5 then
    raise exception 'At most 5 slow-day messages' using errcode = '54000';
  end if;

  if new.type = 'manual' and new.status = 'scheduled'
     and (tg_op = 'INSERT' or old.status <> 'scheduled')
     and (select count(*) from public.campaigns
          where merchant_id = new.merchant_id and type = 'manual' and status = 'scheduled') >= 10 then
    raise exception 'At most 10 scheduled offers' using errcode = '54000';
  end if;

  return new;
end;
$$;

create trigger check_campaign_changes before insert or update on public.campaigns
  for each row execute function private.check_campaign_changes();


-- =============================================================================
-- 3. SENDING ONE CAMPAIGN (shared by "send now" and the scheduler)
-- =============================================================================

-- Short name shown in lists: the start of the message.
create function private.campaign_title(p_message text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(regexp_replace(btrim(p_message), '\s+', ' ', 'g'), 60);
$$;

-- Is it this customer's birthday on p_date? People born on 29 February
-- celebrate on 28 February when the year has no 29th.
create function private.is_birthday(p_day smallint, p_month smallint, p_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_month = extract(month from p_date) and p_day = extract(day from p_date))
      or (p_month = 2 and p_day = 29
          and extract(month from p_date) = 2 and extract(day from p_date) = 28
          and extract(day from p_date + 1) = 1);
$$;

-- The cards a campaign goes to: every card of the business, or only the
-- cards of customers whose birthday is on p_date.
create function private.campaign_targets(p_campaign public.campaigns, p_date date)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ps.id
  from public.passes ps
  join public.customers c on c.id = ps.customer_id
  where ps.merchant_id = p_campaign.merchant_id
    and (p_campaign.type <> 'birthday' or private.is_birthday(c.birth_day, c.birth_month, p_date));
$$;

-- Is this card in Apple Wallet (an iPhone asked for updates) or Google Wallet?
create function private.in_wallet(p_pass_id uuid, p_google_object_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_google_object_id is not null
      or exists (select 1 from public.apple_device_registrations r where r.pass_id = p_pass_id);
$$;

-- Writes the campaign's message on its cards and records it in the history.
-- Returns the history row's id, or null when nothing was sent: already sent
-- for p_run_date, or an automatic message with nobody to send it to.
--
-- The invisible character: an iPhone only shows a notification when the
-- message on the card CHANGES. When a card already shows exactly this text
-- (the same slow-day message as last week), one zero-width space (U+200B)
-- is added at the end, or removed if it was there. The customer sees the
-- same text, and the iPhone sees a change and shows the notification.
create function private.deliver_campaign(p_campaign public.campaigns, p_run_date date, p_scheduled_for timestamptz)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_message  text := btrim(p_campaign.message);
  v_send_id  uuid;
  v_count    integer;
  v_wallet   integer;
begin
  if p_campaign.type <> 'manual'
     and not exists (select 1 from private.campaign_targets(p_campaign, p_run_date)) then
    return null;
  end if;

  insert into public.campaign_sends (campaign_id, merchant_id, run_date, type, message, scheduled_for)
  values (p_campaign.id, p_campaign.merchant_id, p_run_date, p_campaign.type, v_message, p_scheduled_for)
  on conflict (campaign_id, run_date) do nothing
  returning id into v_send_id;
  if v_send_id is null then
    return null;
  end if;

  with updated as (
    update public.passes ps
    set last_message = case when ps.last_message = v_message then v_message || chr(8203) else v_message end,
        last_message_at = now(),
        last_send_id = v_send_id
    where ps.id in (select private.campaign_targets(p_campaign, p_run_date))
    returning ps.id, ps.google_object_id
  )
  select count(*), count(*) filter (where private.in_wallet(u.id, u.google_object_id))
  into v_count, v_wallet
  from updated u;

  -- Nobody has the card in a wallet: nothing to tell Apple/Google, it's done.
  update public.campaign_sends
  set recipients_count = v_count,
      wallet_count = v_wallet,
      status = case when v_wallet > 0 then 'sending' else 'sent' end::public.send_status,
      finished_at = case when v_wallet > 0 then null else now() end
  where id = v_send_id;

  return v_send_id;
end;
$$;

-- A history row for an offer that could not go out (and why).
create function private.record_failed_send(p_campaign public.campaigns, p_run_date date, p_error text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.campaign_sends
    (campaign_id, merchant_id, run_date, type, message, scheduled_for, status, error, finished_at)
  values
    (p_campaign.id, p_campaign.merchant_id, p_run_date, p_campaign.type, btrim(p_campaign.message),
     p_campaign.scheduled_at, 'failed', p_error, now())
  on conflict (campaign_id, run_date) do nothing;
$$;

-- One campaign at a time per business (stops two sends racing past the daily limit).
create function private.lock_campaigns_of(p_merchant_id uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('campaigns:' || p_merchant_id::text, 0));
$$;


-- =============================================================================
-- 4. FOR THE OWNER (logged in)
-- =============================================================================

-- The owner's business (null for staff and visitors).
create function private.my_owned_merchant()
returns public.merchants
language sql
stable
security definer
set search_path = ''
as $$
  select m.* from public.merchants m where m.id in (select private.my_owned_merchant_ids()) limit 1;
$$;

create function private.check_message(p_message text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_message is null or char_length(btrim(p_message)) not between 1 and 150 then
    raise exception 'The message must have 1 to 150 characters' using errcode = '22023';
  end if;
end;
$$;

-- Who a message would reach, for the campaigns page.
create function public.campaign_audience()
returns table (customers integer, wallet_cards integer, with_birthday integer, offers_today integer, offers_per_day integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.customers c where c.merchant_id = m.id),
    (select count(*)::integer from public.passes ps
     where ps.merchant_id = m.id and private.in_wallet(ps.id, ps.google_object_id)),
    (select count(*)::integer from public.customers c where c.merchant_id = m.id and c.birth_month is not null),
    private.manual_sends_on(m.id, (now() at time zone m.timezone)::date),
    private.manual_daily_limit()
  from public.merchants m
  where m.id in (select private.my_owned_merchant_ids());
$$;

-- Sends an offer to every customer, right now.
--   result = 'sent'          -> send_id filled in; the website then tells the wallets
--            'duplicate'     -> this request was already done (same send_id)
--            'not_active'    -> business unpaid or suspended
--            'daily_limit'   -> already 3 offers today
--            'no_customers'  -> nobody to send to yet
--            'not_owner'     -> only the owner can send offers
create function public.send_offer_now(p_message text, p_request_id uuid)
returns table (result text, send_id uuid, recipients integer, wallet_cards integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_merchant  public.merchants := private.my_owned_merchant();
  v_campaign  public.campaigns;
  v_send      public.campaign_sends;
  v_send_id   uuid;
  v_today     date;
begin
  perform private.check_message(p_message);
  if p_request_id is null then
    raise exception 'Missing request id' using errcode = '22023';
  end if;
  if v_merchant.id is null then
    return query select 'not_owner'::text, null::uuid, null::integer, null::integer;
    return;
  end if;

  perform private.lock_campaigns_of(v_merchant.id);

  select * into v_campaign from public.campaigns c
  where c.request_id = p_request_id and c.merchant_id = v_merchant.id;
  if found then
    select * into v_send from public.campaign_sends s where s.campaign_id = v_campaign.id limit 1;
    return query select 'duplicate'::text, v_send.id, v_send.recipients_count, v_send.wallet_count;
    return;
  end if;

  if not private.is_active(v_merchant) then
    return query select 'not_active'::text, null::uuid, null::integer, null::integer;
    return;
  end if;

  v_today := (now() at time zone v_merchant.timezone)::date;
  if private.manual_sends_on(v_merchant.id, v_today) >= private.manual_daily_limit() then
    return query select 'daily_limit'::text, null::uuid, null::integer, null::integer;
    return;
  end if;

  if not exists (select 1 from public.passes ps where ps.merchant_id = v_merchant.id) then
    return query select 'no_customers'::text, null::uuid, null::integer, null::integer;
    return;
  end if;

  insert into public.campaigns (merchant_id, type, title, message, status, created_by, request_id)
  values (v_merchant.id, 'manual', private.campaign_title(p_message), btrim(p_message), 'sent',
          (select auth.uid()), p_request_id)
  returning * into v_campaign;

  v_send_id := private.deliver_campaign(v_campaign, v_today, now());
  select * into v_send from public.campaign_sends s where s.id = v_send_id;

  return query select 'sent'::text, v_send.id, v_send.recipients_count, v_send.wallet_count;
end;
$$;

-- Plans an offer for a day and hour (the business's local time).
--   result = 'scheduled' | 'duplicate' | 'in_past' | 'too_far' (more than 60 days)
--            | 'too_many' (10 already waiting) | 'not_active' | 'not_owner'
create function public.schedule_offer(p_message text, p_date date, p_hour integer, p_request_id uuid)
returns table (result text, campaign_id uuid, scheduled_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_merchant  public.merchants := private.my_owned_merchant();
  v_campaign  public.campaigns;
  v_at        timestamptz;
begin
  perform private.check_message(p_message);
  if p_request_id is null or p_date is null or p_hour is null or p_hour not between 8 and 22 then
    raise exception 'Missing or invalid day/hour' using errcode = '22023';
  end if;
  if v_merchant.id is null then
    return query select 'not_owner'::text, null::uuid, null::timestamptz;
    return;
  end if;

  select * into v_campaign from public.campaigns c
  where c.request_id = p_request_id and c.merchant_id = v_merchant.id;
  if found then
    return query select 'duplicate'::text, v_campaign.id, v_campaign.scheduled_at;
    return;
  end if;

  if not private.is_active(v_merchant) then
    return query select 'not_active'::text, null::uuid, null::timestamptz;
    return;
  end if;

  v_at := (p_date + make_time(p_hour, 0, 0)) at time zone v_merchant.timezone;
  if v_at <= now() then
    return query select 'in_past'::text, null::uuid, v_at;
    return;
  end if;
  if v_at > now() + interval '60 days' then
    return query select 'too_far'::text, null::uuid, v_at;
    return;
  end if;

  begin
    insert into public.campaigns (merchant_id, type, title, message, status, scheduled_at, created_by, request_id)
    values (v_merchant.id, 'manual', private.campaign_title(p_message), btrim(p_message), 'scheduled', v_at,
            (select auth.uid()), p_request_id)
    returning * into v_campaign;
  exception when sqlstate '54000' then
    return query select 'too_many'::text, null::uuid, null::timestamptz;
    return;
  end;

  return query select 'scheduled'::text, v_campaign.id, v_campaign.scheduled_at;
end;
$$;


-- =============================================================================
-- 5. TELLING APPLE AND GOOGLE (called by the website)
--    Two callers: the owner right after "send now" (logged in), and the
--    scheduler's call to /api/cron/campaigns (no login: it proves itself
--    with the secret from private.scheduler_settings).
-- =============================================================================

create function private.is_scheduler(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_secret is not null
     and char_length(p_secret) >= 32
     and exists (select 1 from private.scheduler_settings s where s.secret = p_secret);
$$;

-- May this caller push this send? Its owner, or the scheduler.
create function private.may_push(p_send public.campaign_sends, p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_send.merchant_id in (select private.my_owned_merchant_ids()) or private.is_scheduler(p_secret);
$$;

-- Wallets still to be told, and not being told by someone else right now.
create function private.push_waiting(p_send public.campaign_sends)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_send.status = 'sending'
     and p_send.push_attempts < 3
     and (p_send.last_push_at is null or p_send.last_push_at < now() - interval '10 minutes')
     and p_send.started_at > now() - interval '1 day';
$$;

-- Takes the job "tell the wallets about this send" and returns its cards
-- (only cards in a wallet). No rows = nothing to do (already done, being
-- done by another call, or nobody to tell).
create function public.claim_campaign_push(p_send_id uuid, p_secret text default null)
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
  reward_text       text,
  send_message      text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_send  public.campaign_sends;
begin
  select * into v_send from public.campaign_sends s where s.id = p_send_id;
  if not found or not private.may_push(v_send, p_secret) then
    return;
  end if;

  update public.campaign_sends s
  set push_attempts = s.push_attempts + 1, last_push_at = now()
  where s.id = p_send_id and private.push_waiting(s)
  returning * into v_send;
  if not found then
    return;
  end if;

  return query
  select ps.id,
         coalesce((select array_agg(distinct r.push_token)
                   from public.apple_device_registrations r where r.pass_id = ps.id), '{}'),
         ps.google_object_id,
         ps.serial_number, ps.stamps, ps.rewards_redeemed, ps.last_message, ps.updated_at,
         c.name, c.locale,
         m.id, m.name, m.slug, m.category, m.logo_url, m.brand_color, m.city, m.phone,
         p.card_title, p.stamps_required, p.reward_text,
         v_send.message
  from public.passes ps
  join public.customers c on c.id = ps.customer_id
  join public.merchants m on m.id = ps.merchant_id
  join public.loyalty_programs p on p.id = ps.program_id
  where ps.last_send_id = v_send.id
    and private.in_wallet(ps.id, ps.google_object_id);

  -- The cards left the wallets since: nothing to tell, it's done.
  if not found then
    update public.campaign_sends set status = 'sent', finished_at = now() where id = v_send.id;
  end if;
end;
$$;

-- The wallets were told: mark the send as done, remember how many cards
-- failed, and forget iPhones that Apple says are gone.
create function public.finish_campaign_push(
  p_send_id      uuid,
  p_failed       integer default 0,
  p_dead_tokens  text[] default '{}',
  p_secret       text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_send  public.campaign_sends;
begin
  select * into v_send from public.campaign_sends s where s.id = p_send_id;
  if not found or not private.may_push(v_send, p_secret) then
    return false;
  end if;

  delete from public.apple_device_registrations r
  using public.passes ps
  where r.pass_id = ps.id
    and ps.merchant_id = v_send.merchant_id
    and r.push_token = any (coalesce(p_dead_tokens, '{}'));

  update public.campaign_sends s
  set status = 'sent', finished_at = now(), push_failed = greatest(coalesce(p_failed, 0), 0)
  where s.id = v_send.id and s.status = 'sending';
  return found;
end;
$$;

-- Gives up on sends that were tried 3 times or are more than a day old
-- (the message is on the cards anyway; only the notification is missing).
create function private.close_stale_sends()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with closed as (
    update public.campaign_sends s
    set status = 'sent', finished_at = now(), error = 'wallet_push_incomplete'
    where s.status = 'sending'
      and ((s.push_attempts >= 3 and s.last_push_at < now() - interval '10 minutes')
           or s.started_at <= now() - interval '1 day')
    returning 1
  )
  select count(*)::integer from closed;
$$;

-- For /api/cron/campaigns: the sends whose wallets still need to be told.
-- A wrong secret is refused with an error.
create function public.campaign_pushes_due(p_secret text)
returns setof uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_scheduler(p_secret) then
    raise exception 'Not allowed' using errcode = '28000';
  end if;

  perform private.close_stale_sends();
  return query
  select s.id from public.campaign_sends s
  where private.push_waiting(s)
  order by s.started_at
  limit 50;
end;
$$;


-- =============================================================================
-- 6. THE SCHEDULER
--    pg_cron runs private.campaign_tick() every 10 minutes, inside the
--    database (it needs no login). It:
--      1. sends what is due: birthday and slow-day messages at their hour,
--         offers at their planned time (writes them on the cards);
--      2. if wallets need to be told, calls https://yoursite/api/cron/campaigns
--         (with pg_net) so the website pushes to Apple and Google.
--    A message is sent from its hour until 2 hours later (so a short outage
--    doesn't lose it), never twice on the same day.
-- =============================================================================

create function private.deliver_due_campaigns(p_now timestamptz default now())
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_campaign  public.campaigns;
  v_merchant  public.merchants;
  v_local     timestamp;
  v_target    timestamp;
  v_day       date;
  v_error     text;
  v_count     integer := 0;
begin
  for v_campaign in
    select c.* from public.campaigns c
    where (c.type in ('birthday', 'slow_day') and c.status = 'active')
       or (c.type = 'manual' and c.status = 'scheduled' and c.scheduled_at <= p_now)
    order by c.created_at
  loop
    begin
      select * into v_merchant from public.merchants m where m.id = v_campaign.merchant_id;
      perform private.lock_campaigns_of(v_merchant.id);
      v_local := p_now at time zone v_merchant.timezone;

      if v_campaign.type = 'manual' then
        -- An offer whose planned time has come. Can it go out?
        v_day := (v_campaign.scheduled_at at time zone v_merchant.timezone)::date;
        v_error := case
          when not private.is_active(v_merchant) then 'not_active'
          when p_now > v_campaign.scheduled_at + interval '2 hours' then 'missed'
          when private.manual_sends_on(v_merchant.id, v_day) >= private.manual_daily_limit() then 'daily_limit'
        end;

        -- Changing the status first also makes sure only one run handles it.
        update public.campaigns c
        set status = case when v_error is null then 'sent' else 'cancelled' end::public.campaign_status
        where c.id = v_campaign.id and c.status = 'scheduled'
        returning * into v_campaign;
        continue when not found;

        if v_error is not null then
          perform private.record_failed_send(v_campaign, v_day, v_error);
        elsif private.deliver_campaign(v_campaign, v_day, v_campaign.scheduled_at) is not null then
          v_count := v_count + 1;
        end if;
        continue;
      end if;

      -- Birthday and slow-day messages: only for businesses that can use the app.
      continue when not private.is_active(v_merchant);
      v_target := date_trunc('day', v_local) + make_interval(hours => v_campaign.send_hour);
      continue when v_local < v_target or v_local >= v_target + interval '2 hours';
      continue when v_campaign.type = 'slow_day'
                and not (extract(isodow from v_local)::smallint = any (v_campaign.weekdays));

      if private.deliver_campaign(v_campaign, v_local::date, v_target at time zone v_merchant.timezone) is not null then
        v_count := v_count + 1;
      end if;
    exception when others then
      -- One broken campaign must not stop the others.
      raise warning 'Campaign % was not sent: %', v_campaign.id, sqlerrm;
    end;
  end loop;
  return v_count;
end;
$$;

-- What pg_cron runs every 10 minutes.
create function private.campaign_tick()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_sent      integer := private.deliver_due_campaigns();
  v_settings  private.scheduler_settings;
begin
  perform private.close_stale_sends();
  if not exists (select 1 from public.campaign_sends s where private.push_waiting(s)) then
    return format('%s new send(s), no wallet to tell', v_sent);
  end if;

  select * into v_settings from private.scheduler_settings where id;
  if not found or to_regnamespace('net') is null then
    return format('%s new send(s); cannot tell the wallets: run private.start_campaign_scheduler()', v_sent);
  end if;

  -- pg_net sends the request in the background; the website answers at once
  -- and does the work after answering.
  perform net.http_post(
    url := v_settings.site_url || '/api/cron/campaigns',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'Authorization', 'Bearer ' || v_settings.secret),
    timeout_milliseconds := 10000
  );
  return format('%s new send(s); asked %s to tell the wallets', v_sent, v_settings.site_url);
end;
$$;

-- Run ONCE in the SQL Editor (README, section 4d), after turning on the
-- pg_cron and pg_net extensions:
--   select private.start_campaign_scheduler('https://your-site.vercel.app');
-- Run it again with a new address if your website address changes.
create function private.start_campaign_scheduler(p_site_url text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_url  text := rtrim(btrim(coalesce(p_site_url, '')), '/');
begin
  if v_url !~ '^https://[^/\s]+$' then
    raise exception 'Give your website address, like https://your-site.vercel.app (with https, nothing after the name)';
  end if;
  if to_regnamespace('cron') is null then
    raise exception 'Turn on the pg_cron extension first: Database → Extensions → pg_cron';
  end if;
  if to_regnamespace('net') is null then
    raise exception 'Turn on the pg_net extension first: Database → Extensions → pg_net';
  end if;

  -- The secret is made here and never leaves the database (and your website's requests).
  insert into private.scheduler_settings (id, site_url, secret)
  values (true, v_url, encode(extensions.gen_random_bytes(32), 'hex'))
  on conflict (id) do update set site_url = excluded.site_url, updated_at = now();

  -- Same name again = the job is replaced, not doubled.
  perform cron.schedule('yamouri-campaigns', '*/10 * * * *', 'select private.campaign_tick()');

  return format('OK: campaigns are checked every 10 minutes; wallets are told through %s/api/cron/campaigns', v_url);
end;
$$;

create function private.stop_campaign_scheduler()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform cron.unschedule('yamouri-campaigns');
  return 'Stopped: no automatic messages until you run private.start_campaign_scheduler() again';
end;
$$;


-- =============================================================================
-- 7. WHO MAY CALL WHAT
-- =============================================================================

-- New functions can be called by everyone by default: take that back.
revoke all on function private.manual_daily_limit() from public;
revoke all on function private.manual_sends_on(uuid, date) from public;
revoke all on function private.check_campaign_changes() from public;
revoke all on function private.campaign_title(text) from public;
revoke all on function private.is_birthday(smallint, smallint, date) from public;
revoke all on function private.campaign_targets(public.campaigns, date) from public;
revoke all on function private.in_wallet(uuid, text) from public;
revoke all on function private.deliver_campaign(public.campaigns, date, timestamptz) from public;
revoke all on function private.record_failed_send(public.campaigns, date, text) from public;
revoke all on function private.lock_campaigns_of(uuid) from public;
revoke all on function private.my_owned_merchant() from public;
revoke all on function private.check_message(text) from public;
revoke all on function private.is_scheduler(text) from public;
revoke all on function private.may_push(public.campaign_sends, text) from public;
revoke all on function private.push_waiting(public.campaign_sends) from public;
revoke all on function private.close_stale_sends() from public;
revoke all on function private.deliver_due_campaigns(timestamptz) from public;
revoke all on function private.campaign_tick() from public;
revoke all on function private.start_campaign_scheduler(text) from public;
revoke all on function private.stop_campaign_scheduler() from public;

-- The private helpers above get no grants: only the public functions below
-- use them, and those run with the database owner's rights. The scheduler
-- functions (deliver_due_campaigns, campaign_tick, start/stop_campaign_scheduler)
-- can only be run by the database owner: pg_cron, and you in the SQL Editor.

revoke all on function public.campaign_audience() from public, anon;
revoke all on function public.send_offer_now(text, uuid) from public, anon;
revoke all on function public.schedule_offer(text, date, integer, uuid) from public, anon;
revoke all on function public.claim_campaign_push(uuid, text) from public;
revoke all on function public.finish_campaign_push(uuid, integer, text[], text) from public;
revoke all on function public.campaign_pushes_due(text) from public;

-- The owner (each function checks the business itself).
grant execute on function public.campaign_audience() to authenticated, service_role;
grant execute on function public.send_offer_now(text, uuid) to authenticated, service_role;
grant execute on function public.schedule_offer(text, date, integer, uuid) to authenticated, service_role;

-- The owner after "send now", or the scheduler's call (no login, with the secret).
grant execute on function public.claim_campaign_push(uuid, text) to anon, authenticated, service_role;
grant execute on function public.finish_campaign_push(uuid, integer, text[], text) to anon, authenticated, service_role;
grant execute on function public.campaign_pushes_due(text) to anon, authenticated, service_role;
