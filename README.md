# Yamouri — digital loyalty cards for Moroccan shops

Businesses (salons, cafés, shops…) create a loyalty card. Customers add it to
Apple Wallet or Google Wallet, staff scan it to add stamps, and the customer
gets a reward. The app speaks **Darija (Arabic script, right-to-left)** by
default and **French** as second language.

**Status: Phase 1 is done.** That covers:

- email login: tap the link in the email (a 6-digit code can be switched on later)
- business onboarding in 3 steps
- a card designer with a live preview
- the dashboard

Wallet passes come in Phase 2.

---

## 1. What you need on your computer

- **Node.js 22 or newer.** Check with `node -v`. Download it from https://nodejs.org.
- **A free Supabase account** at https://supabase.com.

## 2. Create the Supabase project (one time, about 10 minutes)

> I couldn't open Supabase's website from my work environment. The menu names
> below are correct as of late 2026, but a label may be slightly different.

1. On https://supabase.com/dashboard, click **New project**.
   - Region: pick a European one (e.g. *West EU (Paris)* or *Central EU (Frankfurt)*). It's closest to Morocco.
   - Save the database password somewhere safe. The app doesn't need it, but you may later.
2. **Create the tables.** In the left menu, open **SQL Editor**, then **New query**.
   Open `supabase/migrations/20261210000000_initial_schema.sql` from this project, copy **all** of it,
   paste it into the editor and click **Run**. You should see "Success. No rows returned".
3. **Login emails: nothing to do for now.** The app uses Supabase's standard emails. They're in English,
   from "Supabase Auth": "Confirm your email address" the first time, then "Log In". Tapping the link logs
   you in, in whatever browser opens it. See "Later: login code" below.
4. **Website address.** This matters: without it the email link can't bring you back to the app. Go to **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: add `http://localhost:3000/**`
   - When the app goes online, change the Site URL to `https://your-domain.ma` and add `https://your-domain.ma/**`.
5. Check that **Authentication → Sign In / Providers → Email** is enabled. It is enabled by default.

### Where to find the keys

The app needs two values from Supabase. The easiest place to get them is the **Connect** button at the top of
your project's dashboard. Or:

| What | Where in the Supabase dashboard | Looks like | Goes in `.env.local` as |
|---|---|---|---|
| Project URL | **Project Settings → Data API** (or the **Connect** button) | `https://abcdefgh.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable key | **Project Settings → API Keys**, then the **Publishable key** row | `sb_publishable_...` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

- If your project only shows "anon" and "service_role" keys (tab **Legacy API Keys**), use the **anon** key instead.
  It's a long text starting with `eyJ`. It works the same way.
- The **secret key** (`sb_secret_...`, or the legacy **service_role** key) is **not needed yet**. It comes in Phase 2.
  Never put it in a variable starting with `NEXT_PUBLIC_`, never paste it in chat, and never commit it.

### About the emails Supabase sends

Supabase's built-in email sender is only for testing:

- it sends just **a few emails per hour**
- it may only deliver to the email addresses of your Supabase team

That's enough to test with your own email. **Before real businesses sign up**, connect a real email service
under **Project Settings → Authentication → SMTP Settings**. Resend and Brevo both have free plans.
I'll remind you before launch.

### Later: login code (after you connect your own email sender)

Supabase only lets you change the email text once your own email sender (SMTP) is connected. Then:

1. In **Authentication → Emails**, open **Magic link**:
   - subject: `الكود ديالك / Votre code : {{ .Token }}`
   - body: the whole content of `supabase/templates/login-code.html`
   - click **Save**
2. Do the same for **Confirm signup** (same subject, same body). The email is then bilingual and shows a 6-digit code **and** a link.
3. To make the login page ask for the code, add `NEXT_PUBLIC_LOGIN_WITH_CODE=true`:
   - on your computer: in `.env.local`
   - online: in Vercel's **Environment Variables**, then **Redeploy**

   The link keeps working too.

## 3. Run the app on your computer

```bash
npm install                 # first time only: downloads the libraries
cp .env.example .env.local  # creates your private settings file
```

Open `.env.local` and fill in the two Supabase values from the table above. Keep
`NEXT_PUBLIC_SITE_URL=http://localhost:3000`. Then run:

```bash
npm run dev
```

Open http://localhost:3000 on your computer. To try it on your phone, your phone must be on the same Wi-Fi.
Use the "Network" address that `npm run dev` prints, and add it to the Redirect URLs in Supabase too.

## 4. Test Phase 1 by hand (5 minutes)

1. **Home page.** It should be in Darija, right-to-left. Click **Français** at the top: everything switches to French, left-to-right. Switch back.
2. Click **Start for free** (بدا فابور). Type your email: the page says "check your email".
   Open the email from "Supabase Auth" and tap the link. You land on **"Create your card"**.
3. **Step 1:** type a business name. If it's in Latin letters, the page address (`localhost:3000/your-name`)
   fills itself in and shows **متوفر** (available). If it's in Arabic letters, type the address yourself
   in small Latin letters, e.g. `salon-yasmine`. Try `admin`: it's refused, because some words are reserved for the app.
4. **Step 2:** upload a logo (PNG/JPG/WebP) and pick a color. The card preview changes immediately.
5. **Step 3:** choose the number of stamps (2–20) and type the reward. Click **صاوب البطاقة**.
6. You arrive on the **dashboard**. You should see:
   - your business name
   - "free trial until …" (14 days from today)
   - your card
   - your customer link
7. Click **Edit card**, change something, then save. The dashboard shows the change.
8. Click the exit icon (top corner) to log out. Opening `localhost:3000/dashboard` now sends you to the login page.

**Make yourself super admin** (needed in Phase 6). After logging in once, run this in the Supabase **SQL Editor**:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'your-email@example.com';
```

## 4b. Put it online with Vercel (works from a phone)

1. Do section 2 first (Supabase project, tables).
2. On https://vercel.com, tap **Sign Up**, choose **Hobby**, then **Continue with GitHub**.
3. Tap **Add New… → Project**. If `loyalty-wallet` isn't listed, tap **Adjust GitHub App Permissions**,
   allow the `loyalty-wallet` repository, then come back.
4. Tap **Import** next to `loyalty-wallet`. Leave every setting as it is, except **Environment Variables**,
   where you add these two:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = your publishable key

   You don't need `NEXT_PUBLIC_SITE_URL` yet: the app uses the Vercel address by itself.
5. Tap **Deploy** and wait about 2 minutes. Your address appears under **Domains**, e.g. `https://loyalty-wallet.vercel.app`.
6. Back in Supabase, open **Authentication → URL Configuration**:
   - **Site URL** = your Vercel address
   - add `https://your-vercel-address/**` to **Redirect URLs**
7. Open the Vercel address on your phone and do the test in section 4.

From now on, every change merged into `main` goes online by itself.
Vercel's free **Hobby** plan is for personal and test use. Before real businesses pay you, switch to **Pro**.

## 5. Automatic checks

```bash
npm run check   # lint (code style) + typecheck + unit tests
npm run build   # makes sure the production build works
```

There is also a database security test. It needs PostgreSQL 15+ installed locally (`psql` command).
**Never** run it against your real Supabase project:

```bash
scripts/check-db.sh postgres://postgres@localhost:5432/postgres
```

It creates a throwaway database called `loyalty_checks` and checks that:

- one business can never see or change another business's data
- staff can't do owner things
- customers can't add stamps themselves

…and more. Every line should say `PASS`.

## 6. Language and text

- All text lives in `messages/ar.json` (Darija) and `messages/fr.json` (French). The code never contains user-facing sentences.
- **Please have a native Darija speaker read `messages/ar.json`** before launch, and adjust the words to how your customers talk.
- A test checks that both files have the same keys. If you add a sentence in one file, add it in the other.

## 7. How the code is organised

```
supabase/migrations/      the database: tables + security rules (RLS)
supabase/templates/       the login email
supabase/checks/          database security tests (local only)
messages/                 Darija + French text
src/proxy.ts              runs before every page: language + login check
src/i18n/                 language settings
src/app/[locale]/         the pages (home, login, onboarding, dashboard, card editor)
src/app/auth/confirm/     the link inside the login email
src/components/ui/        basic building blocks (buttons, inputs, cards)
src/components/card-preview/   the wallet card preview
src/components/card-designer/  the form pieces (color picker, stamps, logo…)
src/lib/validation/       rules for what users can type (names, slug, colors)
src/lib/supabase/         connection to Supabase
```

## 8. Coming next, and what you'll need to provide

| Phase | What | What you'll need to give me |
|---|---|---|
| 2 | Public customer page, Apple/Google Wallet passes, printable QR, test mode without certificates | Supabase **secret key**. Later: Apple Developer account ($99/year) + Pass Type ID certificate, Google Wallet issuer account + service account JSON |
| 3 | Staff scanning, stamps, rewards, live pass updates | Same Apple/Google items |
| 4 | Campaigns (manual, birthday, slow days) | A real email/SMTP service; maybe an SMS provider |
| 5 | Dashboard stats | Nothing |
| 6 | Admin panel + manual billing | Nothing (CMI online payment later) |
| Launch | Online on Vercel | A domain name + a Vercel account |
