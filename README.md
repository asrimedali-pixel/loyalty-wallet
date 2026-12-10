# Yamouri — digital loyalty cards for Moroccan shops

Businesses (salons, cafés, shops…) create a loyalty card. Customers add it to
Apple Wallet or Google Wallet, staff scan it to add stamps, and the customer
gets a reward. The app speaks **Darija (Arabic script, right-to-left)** by
default and **French** as second language.

**Status: Phase 2 is done.**

Phase 1 covers:

- email login: tap the link in the email (a 6-digit code can be switched on later)
- business onboarding in 3 steps
- a card designer with a live preview
- the dashboard

Phase 2 adds:

- each business's public page, `yoursite.ma/{slug}`: customers sign up with name + phone (+ birthday if they want)
  and see their card with its QR code
- **Add to Apple Wallet** (a `.pkpass` file) and **Add to Google Wallet** buttons
- a printable QR poster for the counter (print, PNG or SVG)
- a **test mode** that works without any Apple or Google account

Staff scanning and stamps come in Phase 3.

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
   Then do the same, in a new query, for each other file in `supabase/migrations/`, **in name order**
   (the date at the start of the name). Each file only needs to run once.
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
- The **secret key** (`sb_secret_...`, or the legacy **service_role** key) is **not needed yet**. It comes in Phase 3.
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

## 4a. Test Phase 2 by hand (10 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261211000000_phase2_public_join.sql`
(open it, copy all, paste in a new query, **Run**). It adds the database functions the public page uses.
It's safe for a site that's already online: it only adds things.

1. Log in. On the **dashboard** you now see:
   - your public link, with **شوف الصفحة** (open) and **نسخ الرابط** (copy) buttons
   - the number of customers (0)
   - a yellow box saying the Wallet buttons are in **test mode**
2. **Be a customer.** Open your public link in a private window, another browser or another phone
   (`localhost:3000/your-slug` on your computer). You see your card and a short form.
3. Type a name, a phone number (`06 12 34 56 78`, `+212 6…` and Arabic digits all work), and a birthday if you like.
   Tick the box and tap **خود البطاقة**. You now see **your card**: 0 stamps, the reward and a QR code.
   Close the page and open it again: the card is still there (the browser remembers it for about a year).
4. Tap **زيد لـ Apple Wallet**. A file called `your-slug-TEST.pkpass` downloads.
   In test mode **an iPhone will refuse to add it**: that's expected. It works once your Apple certificate is set up (section 9).
5. Tap **زيد لـ Google Wallet**. In test mode you see text describing the card Google would receive, instead of Google's page.
6. In another private window, sign up again with **the same phone number**: you get "هاد الرقم عندو بطاقة من قبل هنا" (this number already has a card).
7. Back on the dashboard (refresh): **1 customer**. Tap **طبع كود QR**: you get an A4 poster in Darija and French.
   Try **طبع** (print) and the PNG / SVG downloads. Scan the QR code with your phone camera. On Vercel it opens your page.
   On your computer it points to `localhost`, which your phone can't open: that's normal.
8. Change the reward in **بدل البطاقة** (edit card). Reload the public page: the new reward shows right away.
9. On the public page, tap **Français**: the page and the Wallet cards are in French.

Good to know:

- A business whose trial or subscription has ended can't take **new** customers. Existing customers still see their card.
- Opening a `.pkpass` from inside Instagram, WhatsApp or Facebook may not work: those apps use their own browser.
  Open the page in **Safari** on iPhone.
- Customers' cards don't update by themselves yet. Stamps and live updates come in Phase 3.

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
- the public sign-up only accepts valid data, never shows someone else's card, and stops when a business's subscription has ended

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
src/app/[locale]/[slug]/  a business's public page: customer sign-up + "my card"
src/app/[locale]/dashboard/qr/  the printable QR poster
src/app/api/wallet/       Apple .pkpass download, Google Wallet link, card icon
src/app/api/qr/           the QR code image (PNG or SVG)
src/app/auth/confirm/     the link inside the login email
src/components/ui/        basic building blocks (buttons, inputs, cards)
src/components/card-preview/   the wallet card preview
src/components/card-designer/  the form pieces (color picker, stamps, logo…)
src/components/wallet/    the Add to Apple / Google Wallet buttons
src/lib/wallet/           builds the Apple and Google cards (test mode and live mode)
src/lib/data/             reads data from Supabase
src/lib/validation/       rules for what users can type (names, slug, colors, phone)
src/lib/supabase/         connection to Supabase
```

## 8. Coming next, and what you'll need to provide

| Phase | What | What you'll need to give me |
|---|---|---|
| 2 ✅ | Public customer page, Apple/Google Wallet passes, printable QR, test mode without certificates | Nothing to test it. For real cards: the Apple and Google items in section 9 |
| 3 | Staff scanning, stamps, rewards, live pass updates | Supabase **secret key** (in Vercel only, never in chat) + the Apple/Google items in section 9 |
| 4 | Campaigns (manual, birthday, slow days) | A real email/SMTP service; maybe an SMS provider |
| 5 | Dashboard stats | Nothing |
| 6 | Admin panel + manual billing | Nothing (CMI online payment later) |
| Launch | Online on Vercel | A domain name + a Vercel account |

## 9. Real Apple and Google Wallet cards (when you're ready)

Until you do this, the app stays in **test mode**: everything works, but phones won't add the cards.
You can do it any time before launch. The values go in `.env.local` on your computer and in
**Vercel → Project → Settings → Environment Variables** online (then **Redeploy**).
They are **secrets**: never commit them, and never paste them in a chat (not even with me).

> I couldn't open Apple's or Google's websites from my work environment. The steps are right as of late 2026,
> but a menu name may be slightly different.

Keep all the files below in a folder **outside** the project, e.g. `yamouri-keys` in your home folder,
so they can never end up on GitHub. You need `openssl`. It's already on Mac and Linux.
On Windows, use **Git Bash** (it comes with Git for Windows).

### Apple Wallet

1. Join the **Apple Developer Program** ($99/year) at https://developer.apple.com/programs/.
   Approval can take a day or two.
2. Your **Team ID**: https://developer.apple.com/account → **Membership details**. It's 10 letters/digits.
   → `APPLE_TEAM_ID`
3. **Pass Type ID**: **Certificates, IDs & Profiles → Identifiers → +** → **Pass Type IDs**.
   Description: `Yamouri loyalty`. Identifier: `pass.ma.yamouri.loyalty`, or use your domain backwards.
   → `APPLE_PASS_TYPE_ID`
4. **Make a private key and a certificate request**, in your `yamouri-keys` folder:

   ```bash
   openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr -subj "/CN=Yamouri Wallet"
   ```

   On Windows Git Bash, put `MSYS_NO_PATHCONV=1 ` in front of that command.
   `pass.key` is your private key: **never share it**.
5. Back on Apple's site, open your Pass Type ID → **Create Certificate** → upload `pass.csr` → **Download**.
   You get `pass.cer`.
6. Download Apple's **Worldwide Developer Relations - G4** certificate from
   https://www.apple.com/certificateauthority/ (file `AppleWWDRCAG4.cer`) into the same folder.
7. Convert both certificates, then turn all three files into one-line text you can paste:

   ```bash
   openssl x509 -inform DER -in pass.cer -out pass-cert.pem
   openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem
   base64 < pass-cert.pem | tr -d '\n' > APPLE_PASS_CERT.b64.txt
   base64 < pass.key      | tr -d '\n' > APPLE_PASS_KEY.b64.txt
   base64 < wwdr.pem      | tr -d '\n' > APPLE_WWDR_CERT.b64.txt
   ```

   Open each `.b64.txt` file and paste its content as the value with the same name.
   Leave `APPLE_PASS_KEY_PASSPHRASE` empty (this key has no password).

   *Already made the certificate on a Mac with Keychain and exported a `.p12`?* Then use
   `openssl pkcs12 -in cert.p12 -clcerts -nokeys -out pass-cert.pem` and
   `openssl pkcs12 -in cert.p12 -nocerts -nodes -out pass.key` instead of steps 4–5
   (if openssl says "unsupported", add `-legacy` right after `pkcs12`).
8. Restart `npm run dev` (or Redeploy on Vercel). The yellow "test mode" box on the dashboard disappears for Apple.
   If something is wrong, the box says which value. On an iPhone, in Safari, **زيد لـ Apple Wallet** now adds the card.

The certificate is valid for one year. Apple emails you before it expires: make a new one (steps 4–7).

### Google Wallet

1. Open the **Google Pay & Wallet Console**: https://pay.google.com/business/console. Create your business profile,
   then open **Google Wallet API**. Copy the **Issuer ID** (a long number). → `GOOGLE_WALLET_ISSUER_ID`
2. Open **Google Cloud**: https://console.cloud.google.com. Create a project (e.g. `yamouri`).
   **APIs & Services → Library**: search **Google Wallet API** → **Enable**.
3. **IAM & Admin → Service Accounts → Create service account**. Name: `yamouri-wallet`. You don't need any role.
   Open it → **Keys → Add key → Create new key → JSON**. A `.json` file downloads: it contains a private key,
   so **never share it**. Move it to your `yamouri-keys` folder.
4. Back in the **Pay & Wallet Console → Users**, invite the service account's email address
   (it ends in `.iam.gserviceaccount.com`) as **Developer**.
5. Turn the JSON file into one line, then paste it as `GOOGLE_WALLET_SERVICE_ACCOUNT`:

   ```bash
   base64 < your-file.json | tr -d '\n' > GOOGLE_WALLET_SERVICE_ACCOUNT.b64.txt
   ```

6. Restart / Redeploy. **زيد لـ Google Wallet** now opens Google.
   Until Google approves your account, only you and the people added under **Users** can save the card, and it shows "TEST ONLY".
   When you're ready for real customers, click **Request publishing access** in the console.

