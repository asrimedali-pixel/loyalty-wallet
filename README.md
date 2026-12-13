# Yamouri — digital loyalty cards for Moroccan shops

Businesses (salons, cafés, shops…) create a loyalty card. Customers add it to
Apple Wallet or Google Wallet, staff scan it to add stamps, and the customer
gets a reward. The app speaks **Darija (Arabic script, right-to-left)** by
default and **French** as second language.

**Status: Phases 1 to 6 are done.** What's left before launch: section 8.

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

Phase 3 adds:

- a **scan screen** for the counter: read the customer's QR code with the phone or computer camera,
  or type their phone number or card number
- add 1 to 10 stamps per visit, **give the reward** when the card is full, and **undo** a mistake (within 10 minutes)
- a **team** page: the owner adds staff by email; staff log in and only see the scan screen
- **live card updates**: after each stamp or reward (or a change of the card design), the card in Apple Wallet
  and Google Wallet updates by itself (needs the real Apple/Google keys, section 9, and an https address)

Phase 4 adds:

- an **offers and messages** page for the owner: write an offer, see how it looks on a phone's lock screen,
  and **send it now** to every customer or **plan it** for a day and hour
- an automatic **birthday message**, sent on each customer's birthday (for customers who gave their birthday)
- automatic **slow-day messages**: for example "every Tuesday and Wednesday at 15:00"
- a **history** of everything that was sent, with the number of customers reached
- the message shows on the customer's card page, on the card in the wallet, and as a **lock-screen notification**
  (the notification needs the real Apple/Google keys, section 9)

Phase 5 adds (the owner's dashboard):

- **numbers**: total customers, new customers this month, returning-customer rate (customers who came 2 times or more),
  rewards given
- a **bar chart** of visits per day over the last 30 days
- an **"extra revenue" card**: visits × average ticket. The owner types the average ticket in DH
- a **customer list** with search by name or phone number (`06…`, `+212…` or Arabic digits), number of visits and last visit

Phase 6 adds (your side, and billing):

- a **super admin panel** at `/admin`, only for your account: every business with its plan, status, paid-until date,
  number of customers and last payment; **suspend / activate**; **record a payment** by hand (amount, date, new paid-until)
- when a business's paid-until date has passed (or you suspended it), its **dashboard is blocked** with a message in
  Darija and French. Its customers' cards keep working; only new stamps, offers and sign-ups stop
- a ready place to add **online payment** (for example CMI) later: `src/lib/billing/online-payment.ts`. Not built yet

Design update (luxury look + landing page):

- a public **landing page** at `/` (Darija + French): hero with a phone mockup, how it works, benefits, who it's for,
  pricing, FAQ and a WhatsApp button (uses `SUPPORT_WHATSAPP`)
- a **sign-up page** at `/signup` (landing button → sign-up → onboarding)
- **all colors and fonts in one file**: `src/config/theme.ts`
- **prices and trial in one file**: `src/config/pricing.ts`: **monthly 150 DH**, **yearly 900 DH** (shown as -50%,
  1 800 DH crossed out, = 75 DH per month), **7-day free trial**
- the owner **chooses monthly or yearly** in the onboarding (monthly by default; the offer clicked on the landing page
  is pre-selected). The admin panel shows each business's offer and price, and fills in that price when you record a
  payment. Payment stays manual (cash or bank transfer)
- the logo lives in `public/brand/` (full logo + square "Y" icon); the "Y" icon is the favicon, the app icon and the
  wallet-card logo when a business has no logo of its own

Simpler login (owners):

- **sign-up** with the owner's name, email and password (8 characters or more, typed twice), then straight to the
  onboarding. No confirmation email
- **login** with email + password, **"Forgot password?"** (a reset link by email), and an eye button to show the password
- **"Continue with Google"** on the login and sign-up pages (switch it on first: section 2a)
- the email link is still there, as a small **"Receive a link by email"** under the login form
- staff added in **Team** join with Google or the email link (a password alone doesn't prove the email is theirs)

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
3. **Email + password login.** Open **Authentication → Sign In / Providers → Email**: keep it **enabled**, switch
   **Confirm email** **off**, and **Save**. Owners then sign up with a password and go straight to the onboarding.
   The few emails the app still sends ("Forgot password?", "Receive a link by email") are Supabase's standard ones,
   in English, from "Supabase Auth". See "Later: login code" below.
4. **Website address.** This matters: without it the email link can't bring you back to the app. Go to **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: add `http://localhost:3000/**`
   - When the app goes online, change the Site URL to `https://your-domain.ma` and add `https://your-domain.ma/**`.
5. *Optional:* **"Continue with Google"**: section 2a. Until you do it, the button says Google isn't switched on yet.

### Where to find the keys

The app needs two values from Supabase. The easiest place to get them is the **Connect** button at the top of
your project's dashboard. Or:

| What | Where in the Supabase dashboard | Looks like | Goes in `.env.local` as |
|---|---|---|---|
| Project URL | **Project Settings → Data API** (or the **Connect** button) | `https://abcdefgh.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable key | **Project Settings → API Keys**, then the **Publishable key** row | `sb_publishable_...` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

- If your project only shows "anon" and "service_role" keys (tab **Legacy API Keys**), use the **anon** key instead.
  It's a long text starting with `eyJ`. It works the same way.
- The **secret key** (`sb_secret_...`, or the legacy **service_role** key) is **not needed**: the app never uses it.
  Don't add it anywhere. Never paste it in chat, and never commit it.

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

## 2a. "Continue with Google" (optional, about 15 minutes)

> I couldn't open Google's or Supabase's websites from my work environment. The steps are right as of late 2026,
> but a menu name may be slightly different.

1. **Find your Supabase callback address.** It's your Project URL followed by `/auth/v1/callback`, e.g.
   `https://abcdefgh.supabase.co/auth/v1/callback`. (Supabase also shows it as **Callback URL (for OAuth)** in
   **Authentication → Sign In / Providers → Google**.)
2. **Open Google Cloud:** https://console.cloud.google.com. At the top, pick your project, or **New project** →
   name it `yamouri` → **Create** (the Google Wallet project from section 9 is fine too).
3. In the left menu (☰) open **Google Auth Platform** (older name: **APIs & Services → OAuth consent screen**) and
   click **Get started**:
   - App name `Yamouri`, user support email: yours → **Next**
   - Audience: **External** → **Next**
   - Contact information: your email → **Next** → tick the agreement → **Create**
4. **Branding** (left menu): under **Authorized domains** click **Add domain** and type `supabase.co`
   (later also your own domain, e.g. `yamouri.ma`). **Save**.
5. **Data Access** → **Add or remove scopes**: tick `.../auth/userinfo.email`, `.../auth/userinfo.profile` and
   `openid` → **Update** → **Save**. These are basic scopes: Google doesn't need to review the app.
6. **Clients** → **Create client**:
   - Application type: **Web application**, name `Yamouri`
   - **Authorized JavaScript origins**: `http://localhost:3000` and your Vercel address (e.g. `https://loyalty-wallet.vercel.app`)
   - **Authorized redirect URIs**: the Supabase callback address from step 1, exactly
   - **Create**. Copy the **Client ID** and the **Client secret** (keep the secret private: never in chat or GitHub).
7. **Audience** → **Publish app** → **Confirm**. Until you do, only the test users listed there can use Google login.
8. **Back in Supabase:** **Authentication → Sign In / Providers → Google** → switch **Enable Sign in with Google** on,
   paste the **Client ID** (in **Client IDs**) and the **Client secret** → **Save**.
9. Check **Authentication → URL Configuration → Redirect URLs** still has `http://localhost:3000/**` and
   `https://your-vercel-address/**` (section 2, step 4). Nothing to add in `.env.local` or Vercel.
10. Try it: on the login page, **كمل بـ Google** → pick your Google account → you're in. An email that already has an
    account (password or email link) gets Google added to that same account: same business, same admin rights.

## 3. Run the app on your computer

```bash
npm install                 # first time only: downloads the libraries
cp .env.example .env.local  # creates your private settings file
```

On **Windows (PowerShell)**, the second line is `Copy-Item .env.example .env.local`. All the other `npm` commands are the same.

Open `.env.local` and fill in the two Supabase values from the table above. Keep
`NEXT_PUBLIC_SITE_URL=http://localhost:3000`. Then run:

```bash
npm run dev
```

Open http://localhost:3000 on your computer. To try it on your phone, your phone must be on the same Wi-Fi.
Use the "Network" address that `npm run dev` prints, and add it to the Redirect URLs in Supabase too.

## 4. Test Phase 1 by hand (5 minutes)

1. **Home page.** It should be in Darija, right-to-left. Click **Français** at the top: everything switches to French, left-to-right. Switch back.
2. Click the gold **start free** button (7 days). You land on the sign-up page. Type your name, your email and a password
   (twice), then **صاوب الحساب ديالي**. You land on **"Create your card"**.
3. **Step 1:** type a business name. If it's in Latin letters, the page address (`localhost:3000/your-name`)
   fills itself in and shows **متوفر** (available). If it's in Arabic letters, type the address yourself
   in small Latin letters, e.g. `salon-yasmine`. Try `admin`: it's refused, because some words are reserved for the app.
4. **Step 2:** upload a logo (PNG/JPG/WebP) and pick a color. The card preview changes immediately.
5. **Step 3:** choose the number of stamps (2–20) and type the reward. Click **صاوب البطاقة**.
6. You arrive on the **dashboard**. You should see:
   - your business name
   - "free trial until …" (7 days from today) and the offer you chose
   - your card
   - your customer link
7. Click **Edit card**, change something, then save. The dashboard shows the change.
8. Click the exit icon (top corner) to log out. Opening `localhost:3000/dashboard` now sends you to the login page.

**Make yourself super admin** (needed in Phase 6). After logging in once, run this in the Supabase **SQL Editor**:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'your-email@example.com';
```

Your admin account keeps working with the new login: use **توصل برابط فالإيميل** as before, or tap
**نسيتي كلمة السر؟** once to give it a password, or **كمل بـ Google** with the same email.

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
- Stamps and card updates: see section 4c.

## 4c. Test Phase 3 by hand (15 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261212000000_phase3_scan_stamps.sql`
(open it, copy all, paste in a new query, **Run**). It adds the team, stamps and rewards. It only adds things,
so it's safe for a site that's already online. Run it **after** the Phase 2 one.

**A. Scan as the owner** (the owner can use the scan screen too)

1. Have a customer card ready: do steps 2–3 of section 4a on your phone or in a private window, and keep the card open.
2. Log in on your computer. At the top of the dashboard there are two new buttons: **سكاني وزيد طابع** (scan) and **الفريق** (team).
3. Tap **سكاني وزيد طابع**, then **حل الكاميرا** (open camera) and allow the camera.
   Hold the customer's QR code in front of your webcam. The customer's card opens: name, last 4 digits of the phone, stamps.
   - No webcam? Type the customer's phone number (`06…`) or the card number under the QR code (`0A1B-2C3D`) and tap **قلب**.
4. Tap **زيد طابع واحد**. A green message says the stamp was added, and the card shows `1/10` (or your number).
5. Tap **رجع الطابع (غلطة)**: the stamp is taken back. Undo works for 10 minutes, and not after a reward.
6. Use **+** to choose several stamps at once (up to 10 per visit) and add them until the card is full.
   A yellow box appears: **الهدية واجدة**. Extra stamps are kept for the next card (`10/10 +2`).
7. Tap **عطي الهدية** and confirm. The card goes back to the extra stamps (or 0).
8. On the customer's page, reload: it shows how many stamps are left, or that the reward is ready.
9. Tap **الكليان اللي من بعد** (next customer) to scan the next card. The camera opens again by itself.

**B. Add a staff member** (needs a second email address you can open)

1. **الفريق** → type the second email (and a name if you like) → **زيد للفريق**. It shows under **كيتسناو يدخلو** (waiting).
2. In another browser (or a private window), log in with that second email: **كمل بـ Google**, or
   **توصل برابط فالإيميل** and tap the link in the email. This person lands directly on the scan screen of your business.
   They can't open the dashboard, the card editor, the QR poster or the team page.
   (If they create an account with a password instead, the app asks them to tap an email link once: a password alone
   doesn't prove the email is theirs.)
3. Back on **الفريق**, tap **حيد** (remove) next to them: they can no longer scan (they land on "create a business").

Good to know:

- **The camera needs a secure address.** It works on `localhost` on your computer and on your `https://` Vercel address.
  It does **not** work when you open `http://192.168…:3000` from your phone: type the phone number instead, or test on Vercel.
- Supabase's built-in email sender only sends a few emails per hour, and (on new projects) only to email addresses
  that are members of your Supabase organization. If the staff login email doesn't arrive: in Supabase, open
  **Organization settings → Team** and invite that address, or wait a bit and try again. Connecting your own email
  sender (later, section 2) removes these limits.
- One email = one business. An email that already owns a business can't join another one as staff.
- When the trial or subscription has ended, the scan screen still finds cards but can't add stamps or give rewards.
- Pressing a button twice, or pressing it again after a network problem, never adds stamps twice.

**C. Cards updating in the wallet** (only with real Apple/Google keys)

In test mode nothing is sent to Apple or Google: that's expected. With the keys from section 9, **on your Vercel
(https) address**: add your card to Apple Wallet or Google Wallet, then add a stamp. Within a few seconds the card in
the wallet changes, and the phone shows a small notification (for example "باقي ليك 7 طوابع على الهدية").
Changing the card design (colors, reward…) also updates the cards already in wallets.
This can't work on `localhost`: Apple and Google need an `https://` address they can reach.

## 4d. Test Phase 4 by hand (20 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261213000000_phase4_campaigns.sql`
(open it, copy all, paste in a new query, **Run**). It adds offers, birthday and slow-day messages and their history.
It only adds things, so it's safe for a site that's already online. Run it **after** the Phase 3 one.

**A. Send an offer now** (works in test mode, on your computer)

1. Have a customer card ready: do steps 2–3 of section 4a in a private window, and keep the card open.
2. Log in on your computer. The dashboard has a new button: **العروض والميساجات** (offers and messages).
3. At the top you see how many customers you have, how many have the card in a wallet, and how many gave their birthday.
4. Under **صيفط عرض**, type a message (or tap **فكرة 1**). Next to it (below it on a phone) you see how it will
   look on a locked phone.
5. Tap **صيفط ل 1 كليان** and confirm. A green message says it was sent.
6. Scroll down to **التاريخ** (history): the offer is there, with the number of customers.
7. Reload the customer's card page: the message shows under **جديد**.
8. You can send 3 offers per day. The 4th is refused, and the button says so.

**B. Plan an offer**

1. Tap **من بعد** (later), choose a day and an hour, tap **برمج العرض**. It shows under **عروض مبرمجين**.
2. Tap **لغي** (cancel) next to it to cancel it.
3. A planned offer only goes out at its time once the automatic sending is on (part D). Until then you can try it
   by hand, see part C, step 4.

**C. Birthday and slow-day messages**

1. Under **ميساج عيد الميلاد**, keep or change the message, choose an hour, tap **شعل ميساج عيد الميلاد**.
2. Under **الأيام الخاوية**, tap **زيد ميساج للأيام الخاوية**, choose one or more days and an hour, tap **سجل**.
   You can change it (**بدل**), stop it for a while (**وقف**) or delete it (**مسح**). Up to 5.
3. To test now without waiting: sign up a new test customer (another phone number) and give **today** as birthday.
   Set the birthday message hour to the **current** hour (if it's 15:20, choose 15:00).
   Or make a slow-day message for **today** at the current hour.
4. In the Supabase **SQL Editor**, run:

   ```sql
   select private.campaign_tick();
   ```

   This is what the automatic sending does every 10 minutes. Reload the campaigns page: the message is in the history.
   Run it again: nothing is sent twice. A planned offer whose time has come also goes out this way.

**D. Turn on the automatic sending** (one time, for your online site)

The sending runs inside Supabase every 10 minutes, with two Supabase extensions:

1. In Supabase, open **Database → Extensions**. Search **pg_cron** and switch it on (keep the suggested schema).
   Do the same for **pg_net**.
2. In the **SQL Editor**, run this, with **your** Vercel address (no `/` at the end):

   ```sql
   select private.start_campaign_scheduler('https://your-vercel-address.vercel.app');
   ```

   It answers `OK: ...`. If it says to switch on pg_cron or pg_net first, do step 1 again.
   If you change your address later (your own domain), run it again with the new address.
3. 20 minutes later, check that it runs:

   ```sql
   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
   ```

   Each line should say `succeeded`.
4. To stop it one day: `select private.stop_campaign_scheduler();`

Every 10 minutes it sends the birthday, slow-day and planned messages that are due. If some customers have the card
in a wallet, it then calls your website (`/api/cron/campaigns`) with a secret that only the database knows, so the
website tells Apple and Google. There's nothing to add in `.env.local` or Vercel for this.

> I couldn't open Supabase's website from my work environment. The menu names are right as of late 2026, but
> they may be slightly different (pg_cron may also show up under **Integrations → Cron**).

**E. Notifications on the lock screen** (only with real Apple/Google keys, section 9)

On your Vercel (https) address: add your card to Apple Wallet or Google Wallet, then send an offer. Within a few
seconds the phone shows the message as a notification, and the card shows it under **جديد**.
On iPhone, notifications must be allowed for that card (open the card in Wallet → **…** → notifications on).

> I couldn't open Apple's or Google's websites to double-check. As far as I know, Google may show only a few
> message notifications per card per day, and both may group or delay them. That's why we keep 3 offers per day max.

Good to know:

- Messages are 150 characters max. You can only choose sending hours between 08:00 and 22:00 (Morocco time),
  so customers are never woken up at night.
- If the website or the automatic sending was off when a message was due, it is **not** sent more than 2 hours late:
  the history shows it as not sent, with the reason. A birthday message is sent once per customer per year
  (29 February birthdays get it on 28 February in other years).
- When the trial or subscription has ended, nothing is sent (the page says so).
- Customers who didn't add the card to a wallet still see the latest message on their card page.
- Sending the exact same message twice still makes the phone ring: the database adds an invisible mark so the
  card counts as changed.
- Only the owner can open this page. Staff only scan.
- No Supabase secret key is needed, and no new setting.

## 4e. Test Phases 5 and 6 by hand (15 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261214000000_phase5_6_dashboard_admin.sql`
(open it, copy all, paste in a new query, **Run**). Run it **after** the Phase 4 one. It only adds things, so it's safe
for a site that's already online. If you haven't yet, make yourself super admin (the SQL at the end of section 4).

**A. Dashboard (Phase 5)**

1. Have 2 or 3 test customers with a few stamps (sections 4a and 4c). Log in as the owner.
2. The dashboard now shows **الأرقام ديالك** (your numbers): customers, new this month, returning rate, rewards given,
   and the **visits per day** chart. Move the mouse over a bar (or tap it) to see the day and the number of visits.
3. In **المدخول الزايد**, type an average ticket (e.g. `50`) and tap **سجل**. The card shows visits × 50 DH.
4. Tap **لائحة الكليان** (customer list). Search a name, then part of a phone number (`0612`). Tap a number to call it.

**B. Admin panel (Phase 6)**

1. Open `localhost:3000/admin` (or log in with your admin email: if you have no business, you land there directly).
   If you own a business too, the dashboard shows a **لوحة الأدمين** button. Anyone else gets "page not found".
2. You see every business, the blocked ones first, with plan, status, paid-until, customers and last payment.
3. **Block a business by date:** in the Supabase SQL Editor, end a test business's subscription:

   ```sql
   update public.merchants set paid_until = current_date - 1 where slug = 'your-slug';
   ```

   Log in as that business (another browser): every dashboard page now shows the bilingual "subscription ended"
   message. Open a customer's card page: it still works.
4. Back in `/admin`, on that business tap **سجل خلاص** (record payment): amount, payment date, new paid-until
   (the **+1 / +3 / +6 / +12** buttons fill it in), cash or bank transfer, plan. Tap **سجل الخلاص**.
   Reload the business's dashboard: it works again, and shows the new date.
5. Tap **وقف الحساب** (suspend) and confirm: that business sees "account suspended". **شعل الحساب** (activate) undoes it.

Good to know:

- Recording a payment never changes "suspended": activate the business yourself if needed.
- So blocked businesses know how to reach you, add `SUPPORT_WHATSAPP` (and/or `SUPPORT_EMAIL`) in `.env.local`
  and in Vercel: the blocked screen then shows a WhatsApp (and email) button.
- Staff of a blocked business see the same message, asking them to tell the owner.
- No Supabase secret key is needed, and nothing else to set up.

## 4f. Test the offers and the 7-day trial (5 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261215000000_plans_monthly_yearly.sql`
(open it, copy all, paste in a new query, **Run**), **after** the Phase 5-6 one and **before** you put the new website
online. It makes the free trial 7 days for **new** businesses (existing ones keep their paid-until date) and replaces
the old plan names with **monthly** and **yearly** (every existing business becomes monthly).

1. On the home page, in **الأثمنة** (prices): **150 DH** per month, and yearly **900 DH** with **-50%**,
   1 800 DH crossed out and "= 75 DH" per month. Every button says **7** days free.
2. Click the yearly button: the sign-up page shows the chosen offer. Sign up with a new email.
3. The onboarding has a 4th step, **العرض** (offer), with yearly already selected. Create the card.
   The dashboard shows "free trial until …" (7 days from today) and the offer.
4. In `/admin`, that business shows **بالعام · 900 درهم** and **تجربة** (trial). Tap **سجل خلاص**: the amount is already
   **900** and the new date is 12 months later. Choose **بالشهر** to switch: 150 and 1 month. Save: the badge becomes **خدام**.
5. When the 7 days are over (or set `paid_until` in the past, section 4e), the dashboard is blocked until you record a payment.

**Pay my subscription (bank transfer).** In `.env.local` (and Vercel) fill in `PAYMENT_HOLDER`, `PAYMENT_BANK`,
`PAYMENT_RIB`, `PAYMENT_IBAN`, `PAYMENT_SWIFT` and `SUPPORT_WHATSAPP`, then restart `npm run dev`. The bank details are
read only from these settings and shown only to the logged-in owner, never on the home page.

1. On the dashboard, tap the trial badge (**خلص**): the page **خلص الاشتراك** shows the offer and its price, the 3 steps
   (transfer, send the receipt on WhatsApp, activated within 24h) and the bank details with **نسخ** (copy) buttons for
   the RIB and IBAN.
2. **صيفط الوصل ديالي** opens WhatsApp with a message that has the business name and the offer.
3. On the "subscription ended" screen, the owner sees **خلص الاشتراك** too. You then record the payment in `/admin`.

## 4g. Test the simpler login (5 minutes)

**First, one time:** in the Supabase **SQL Editor**, run `supabase/migrations/20261216000000_staff_invite_email_proof.sql`
(open it, copy all, paste in a new query, **Run**), **after** the earlier files. It only replaces one function (staff
must prove their email to join a team), so it's safe for a site that's already online. Check that **Confirm email** is
off (section 2, step 3).

1. **Sign up:** log out, open `/signup`. Tap **صاوب الحساب ديالي** with everything empty: each field says what's
   missing. Fill in name, a new email, a password of 8+ characters twice (tap the eye to see it). You land on the
   onboarding; once the card is made, the dashboard says hello with your name.
2. **Login:** log out, then log in with that email and a wrong password: a clear message. Then the right password:
   you're on the dashboard.
3. **Forgot password:** on the login page tap **نسيتي كلمة السر؟** → **صيفط ليا الرابط**. Open the email from
   "Supabase Auth", tap the link, choose a new password: you're in. Log out and log in with the new password.
4. **Admin + email link:** tap **توصل برابط فالإيميل**, type your admin email, tap the link in the email: you're in
   `/admin` as before.
5. **Google** (after section 2a): tap **كمل بـ Google** on the login or sign-up page.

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

There is also a database security test. It needs PostgreSQL 15+ installed locally (`psql` command) and a bash
terminal (on Windows: **Git Bash**). **Never** run it against your real Supabase project:

```bash
scripts/check-db.sh postgres://postgres@localhost:5432/postgres
```

It creates a throwaway database called `loyalty_checks` and checks that:

- one business can never see or change another business's data
- staff can't do owner things
- a team invitation is only used by a login that proves the email (email link, reset link, Google), never by a password alone
- customers can't add stamps themselves
- staff can only find and stamp cards of their own business, a repeated request never adds stamps twice,
  a reward needs a full card, and undo only works for 10 minutes
- an iPhone needs the card's secret to register for updates or download the new card
- the public sign-up only accepts valid data, never shows someone else's card, and stops when a business's subscription has ended
- campaigns: only the owner sends, at most 3 offers per day, only between 08:00 and 22:00, birthday and slow-day
  messages go out once, at the right day and hour, never to another business's customers, and nothing goes out
  when the subscription has ended; the website can only push a send with the database's secret
- dashboard: the numbers and the visits chart are right, the customer search works (name, `06…`, `+212…`, Arabic
  digits), and staff and other businesses see nothing
- admin and billing: only the super admin lists businesses, suspends them and records payments; a double click
  records a payment once; bad dates are refused; an expired or suspended business can't stamp but its cards still open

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
src/config/theme.ts       ALL colors and fonts (change the look here)
src/config/pricing.ts     the 2 offers (monthly / yearly) and the free-trial length
public/brand/             the Yamouri logo, the "Y" icon and the social-sharing image
src/app/[locale]/         the pages (landing, login, sign-up, onboarding, dashboard, card editor)
src/app/[locale]/login/   email + password, "forgot password", the small email-link option, ./new-password
src/components/landing/   the landing page sections and phone mockup
src/app/[locale]/[slug]/  a business's public page: customer sign-up + "my card"
src/app/[locale]/dashboard/qr/  the printable QR poster
src/app/[locale]/dashboard/scan/  the counter: camera, card lookup, stamps, reward, undo
src/app/[locale]/dashboard/team/  the owner adds and removes staff
src/app/[locale]/dashboard/campaigns/  offers (now or planned), birthday and slow-day messages, history
src/app/[locale]/dashboard/stats/  the dashboard numbers, the visits chart, the "extra revenue" card
src/app/[locale]/dashboard/customers/  the customer list with search
src/app/[locale]/dashboard/blocked/  the "subscription ended / suspended" screen (Darija + French)
src/app/[locale]/dashboard/pay/  "pay my subscription": offer, bank details (PAYMENT_* settings), send the receipt
src/app/[locale]/admin/   the super admin panel: businesses, suspend/activate, record a payment
src/lib/billing/          who may use the dashboard (paid-until), support contact, where online payment (CMI) will plug in
src/lib/stats/            small calculations for the dashboard (returning rate, extra revenue, chart)
src/app/api/cron/campaigns/  called by the database every 10 minutes to tell Apple/Google about new messages
src/lib/campaigns/        tells the wallets about a campaign (claimed from the database, one send at a time)
src/app/api/passkit/      the addresses iPhones call to get card updates (Apple's "web service")
src/app/api/wallet/       Apple .pkpass download, Google Wallet link, card icon
src/app/api/qr/           the QR code image (PNG or SVG)
src/app/auth/confirm/     the link inside the login email (when the bilingual email template is used)
src/app/auth/callback/    where "Continue with Google" comes back
src/lib/auth/             login helpers: error messages, Google, the email-link page, safe return addresses
src/components/ui/        basic building blocks (buttons, inputs, cards)
src/components/card-preview/   the wallet card preview
src/components/card-designer/  the form pieces (color picker, stamps, logo…)
src/components/wallet/    the Add to Apple / Google Wallet buttons
src/lib/wallet/           builds the Apple and Google cards (test and live mode) and sends updates to them
src/lib/loyalty/          the stamp/reward rule and the card lookup (QR code, card number, phone)
src/lib/data/             reads data from Supabase
src/lib/validation/       rules for what users can type (names, slug, colors, phone, messages)
src/lib/supabase/         connection to Supabase
```

## 8. What's built, and what you must set up before launch

| Phase | What | Status |
|---|---|---|
| 1 | Login, onboarding, card designer, dashboard | ✅ |
| 2 | Public customer page, Apple/Google Wallet cards, printable QR, test mode | ✅ |
| 3 | Staff scanning, stamps, rewards, team, live card updates | ✅ |
| 4 | Offers (now or planned), birthday and slow-day messages, history, notifications | ✅ |
| 5 | Dashboard numbers, visits chart, extra revenue, customer list | ✅ |
| 6 | Super admin panel, manual payments, blocked dashboard when unpaid | ✅ (online payment: later) |

**Before real businesses use it**, in this order:

1. **Supabase:** run every file in `supabase/migrations/` in name order (section 2), make yourself super admin
   (end of section 4), and switch on the automatic sending (section 4d, part D).
2. **Domain name:** buy it (e.g. `yamouri.ma`, from a `.ma` registrar, or any domain from Vercel).
3. **Vercel:** deploy (section 4b), then **switch to the Pro plan** before you take money (Hobby is for personal use).
   In **Settings → Domains** add your domain and follow the DNS steps Vercel shows. In **Settings → Environment
   Variables** set `NEXT_PUBLIC_SITE_URL=https://your-domain`, `SUPPORT_WHATSAPP`, `SUPPORT_EMAIL` and your bank account
   (`PAYMENT_HOLDER`, `PAYMENT_BANK`, `PAYMENT_RIB`, `PAYMENT_IBAN`, `PAYMENT_SWIFT`), then **Redeploy**.
   In Supabase, **Authentication → URL Configuration**: Site URL = `https://your-domain`, add `https://your-domain/**`.
   Run `select private.start_campaign_scheduler('https://your-domain');` again with the final address.
4. **Apple Developer** ($99/year): Pass Type ID + certificate (section 9). Do this **after** choosing the final domain:
   Apple cards remember the address they were made on.
5. **Google Wallet:** issuer account + service account (section 9), then **Request publishing access** so every
   customer (not only testers) can save the card.
6. **SMTP (emails):** create a free Resend or Brevo account, verify your domain there, and paste its SMTP settings in
   Supabase (**Project Settings → Authentication → SMTP Settings**). Without it Supabase sends only a few login emails
   per hour. Then you can switch on the bilingual login code (section 2, "Later: login code").
   Also consider switching **Confirm email** back on then: with it off, anyone can create an account with an email
   that isn't theirs (for example to take a real owner's email before they sign up). The sign-up page already handles
   it: it then says "check your email", and the link opens the onboarding.
7. Have a native Darija speaker read `messages/ar.json` (section 6).

Online payment (CMI) is not built: record payments by hand in `/admin`. When you're ready, the place to add it is
`src/lib/billing/online-payment.ts` (the steps are written at the top of that file). You'll need a CMI merchant
account from your bank (store id + store key).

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

**Live updates (Phase 3):** nothing more to set up. The same certificate also sends the "your card changed" signal
to iPhones. It only works when the site runs on an `https://` address (Vercel), not on `localhost`.

> **Choose your final address before real customers add cards.** Each Apple card remembers the website address
> it was made on, and asks *that* address for updates. If you later move from `…vercel.app` to your own domain
> (e.g. `yamouri.ma`), keep the old address working (Vercel does by default) or cards made before won't update.
> This is a good moment to buy the domain name and add it in **Vercel → Settings → Domains**, then set
> `NEXT_PUBLIC_SITE_URL=https://yourdomain` in Vercel and Redeploy.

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

**Live updates (Phase 3):** nothing more to set up, as long as the service account was added as **Developer** in
step 4. The app now creates each customer's card through the Google Wallet API, and changes it after every stamp.
If Google can't be reached at that moment, the button still works: Google creates the card when the customer saves it.

