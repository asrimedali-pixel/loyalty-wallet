-- =============================================================================
-- LOGIN WITH A PASSWORD: joining a team needs a proven email
--
-- Owners can now sign up with an email + password, and "Confirm email" is off
-- in Supabase. So an account no longer proves that its owner can read the
-- emails of that address: anyone could create a password account for
-- "employee@cafe.ma". Before this file, such an account would have joined the
-- team that invited that email (accept_staff_invite only checked that the
-- email was "confirmed", which Supabase now does by itself at sign-up).
--
-- From now on an invitation is only used when THIS login proved the email:
-- the email link, the 6-digit email code, the password-reset link, or Google.
-- Someone logged in with a password gets 'confirm_email' instead: the app then
-- sends them the email link once, and the link makes them join.
--
-- Nothing else changes: same function name, same results, same rights.
-- Run this in the Supabase SQL Editor AFTER the six earlier files. It only
-- replaces one function, so it's safe for a site that's already online.
-- =============================================================================


-- How the person logged in, from the login token ("amr" = authentication
-- methods). True for the methods where they had to open an email sent to
-- that address, or where Google vouched for it.
create function private.login_proves_email()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(
      case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end
    ) as method
    where coalesce(method ->> 'method', method #>> '{}') in
          ('otp', 'magiclink', 'recovery', 'invite', 'email/signup', 'email_change', 'oauth', 'sso/saml')
  );
$$;

revoke all on function private.login_proves_email() from public, anon;
grant execute on function private.login_proves_email() to authenticated, service_role;


-- Called after login by someone who has no business yet.
--   'joined'        -> they were invited and are now staff
--   'member'        -> they already belong to a business (nothing changed)
--   'confirm_email' -> they were invited, but logged in with a password: they
--                      must open the email link once (or use Google) to join
--   'none'          -> no invitation for their (confirmed) email
create or replace function public.accept_staff_invite()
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

  -- A password alone doesn't prove the email belongs to this person.
  if not private.login_proves_email() then
    return 'confirm_email';
  end if;

  insert into public.merchant_users (merchant_id, user_id, role, display_name)
  values (v_invite.merchant_id, v_user_id, 'staff', v_invite.display_name);

  delete from public.staff_invites where merchant_id = v_invite.merchant_id and email = v_email;
  return 'joined';
end;
$$;
