# CLAUDE.md — Yamouri (`loyalty-wallet`)

@AGENTS.md

Guide for Claude (and any developer) working on this repository: what the project is, how it is built,
the rules to follow, and **where the work stopped**. `README.md` is the owner's step-by-step manual
(setup, manual tests, pre-launch checklist); this file is the developer's view.

> **Keep the "Where we stopped" section current.** At the end of every task that changes the project,
> update it (date, what was done, what is next) in the same commit.

---

## ملخص سريع (بالعربية)

- **المشروع:** Yamouri، بطاقات الوفاء الرقمية للمحلات فالمغرب (صالونات، مقاهي، حوانت…). صاحب المحل كيصاوب
  البطاقة ديالو، الكليان كيزيدها لـ Apple Wallet ولا Google Wallet، والخدامة كيسكانيو الكود باش يزيدو الطوابع،
  وملي كتعمر البطاقة كياخد الكليان الهدية. الواجهة بالدارجة (من اليمين لليسار) وبالفرنسية.
- **فين وصلنا (آخر تحديث: 14 دجنبر 2026):** المراحل 1 حتى 6 كاملين ومدموجين فـ `main`، ومن بعدهم: التصميم
  الفاخر وصفحة الاستقبال، العروض بالشهر (150 درهم) وبالعام (900 درهم) مع 7 أيام مجانية، صفحة "خلص الاشتراك"
  بالتحويل البنكي، وأخيرا تسجيل الدخول بالإيميل وكلمة السر وGoogle (PR #6، 13 دجنبر 2026).
  الفحوصات كاملين ناجحين.
- **طريقة الخدمة:** المشروع فالبيسي ← رفع لـ GitHub ← سحب للـ VPS ديال Hostinger.
- **16 دجنبر 2026:** الموقع طالع فـ **https://yamouri.io** فالـ VPS (Docker حدا التطبيقات الأخرى، https خدام).
  التحديث: `bash /docker/yamouri/deploy/update-docker.sh` فالـ VPS.
- **Supabase:** العنوان الجديد متسجل والإرسال الأوتوماتيكي ديال العروض خدام.
- **الخطوة الجاية:** شهادة Apple،
  حساب Google Wallet، خدمة الإيميل (SMTP)، ومراجعة الدارجة. الدفع الأونلاين (CMI) باقي ما تبناش.

---

## 1. The project

**Yamouri** is a digital loyalty-card SaaS for Moroccan small businesses.

- **Owner (merchant):** signs up, designs a stamp card (logo, color, number of stamps, reward), gets a public page
  `site/{slug}` and a printable QR poster, adds staff, sends offers, sees stats, pays a subscription.
- **Customer:** opens the business page, signs up with name + phone (+ optional birthday), gets a card with a QR code,
  adds it to **Apple Wallet** (`.pkpass`) or **Google Wallet**. The card in the wallet updates by itself.
- **Staff:** logs in and only sees the **scan screen**: scan QR / type phone or card number, add stamps,
  give the reward, undo a mistake.
- **Super admin (the platform owner):** `/admin`: every business, suspend/activate, record payments by hand.

UI language: **Darija in Arabic script, RTL, default** (`ar-MA`, no URL prefix) and **French** (`fr-MA`, `/fr` prefix).

## 2. Where we stopped (last update: 2026-12-16)

All feature work is merged into `main`.

**Workflow decided on 2026-12-14 (owner's choice):** the project lives on the owner's **PC** → changes are pushed
to **GitHub** (`asrimedali-pixel/loyalty-wallet`) → the **Hostinger VPS** pulls from GitHub and runs the app.
Hosting moves from Vercel to this VPS. The owner has the Hostinger VPS and the domain **`yamouri.io`** (Hostinger).
VPS: `srv2191070.hstgr.cloud`, IP `2.25.21.138`, Ubuntu 24.04, KVM 4. It **already runs Chatwoot in Docker**
(Hostinger app) plus other apps, all behind Chatwoot's **Traefik** on 80/443: never stop or change them.
Only Claude sessions on the owner's PC (SSH key `~/.ssh/yamouri_vps`, `root@2.25.21.138`) or on the VPS can reach it.

**2026-12-16: live at https://yamouri.io.** Yamouri runs as the Docker container `yamouri_app` in `/docker/yamouri`
(`Dockerfile`, `deploy/docker-compose.yml` with Traefik labels, Let's Encrypt https by Traefik; `www` redirects to the
apex). Update: `bash /docker/yamouri/deploy/update-docker.sh`. See `deploy/VPS.md`, "VPS with Traefik (Docker)".
The nginx/systemd files in `deploy/` are for a plain VPS and are not used on this one. DNS: `A @ → 2.25.21.138`.
Checked: home, `/fr`, `/signup`, `/login`, a business page → 200; `/dashboard` → 307 to `https://yamouri.io/login`.
Supabase (2026-12-16): all 7 migrations are applied; Site URL `https://yamouri.io`, Redirect URLs `https://yamouri.io/**`
and `https://www.yamouri.io/**` (the old `yamouri.vercel.app/**` kept); pg_cron + pg_net on and
`start_campaign_scheduler('https://yamouri.io')` run (OK).
Google Wallet (2026-12-16): live keys on the VPS. Google account `Medali Elasri`: Pay & Wallet Console business
"Yamouri" (issuer `3388000000023250942`), Google Cloud project `yamouri` (Wallet API on), service account
`yamouri-wallet@yamouri.iam.gserviceaccount.com` = Developer in the console. Checked from the VPS: token OK, issuer
visible. Until Google grants **publishing access** (console → Google Wallet API → "Demander"), only console users can
save cards. (A second, unused "Yamouri" business was made by mistake on the owner's other Google account: ignore it.)
**Not done yet:** Google publishing access request, Apple Wallet (needs the owner's Apple Developer account), SMTP,
Google login origins if Google login is used.
The README's Vercel steps (sections 4b, 8) still need rewriting for the VPS.

| Date | PR | What |
|---|---|---|
| 2026-12-10 | (direct) | Phase 1: foundation, email login, onboarding, card designer, dashboard |
| 2026-12-10 | #1 | Phase 2: public customer page, Apple/Google Wallet cards, QR poster, wallet **test mode** |
| 2026-12-10 | #2 | Phase 3: scan screen, stamps, rewards, undo, team (staff), live wallet updates |
| 2026-12-11 | #3 | Phase 4: campaigns (offers now/planned, birthday + slow-day messages, history, pg_cron scheduler) |
| 2026-12-11 | #4 | Phases 5 + 6: dashboard stats, customer list, super admin panel, manual billing, blocked dashboard |
| 2026-12-13 | #5 | Luxury redesign (navy + gold), landing page, `/signup`, monthly/yearly offers, 7-day trial, `/dashboard/pay` |
| 2026-12-13 | #6 | **Latest:** email + password login, "Forgot password", "Continue with Google", staff invite needs an email-proving login |

**State verified on 2026-12-14** (fresh clone, branch `claude/busy-mccarthy-xs54im` = `main` at `2f382e4`):

- `npm run lint`: clean
- `npm run typecheck`: clean (after `npx next typegen`, see section 5)
- `npm test`: 38 files, **252 tests pass**
- `scripts/check-db.sh` against a throwaway local Postgres 16: all **124 database checks PASS**
- `npm run build`: not run here (it needs real Supabase settings in `.env.local`)

**Not recorded in the repo — ask the owner before assuming:** whether the Supabase project exists and which
migrations were run on it, whether the app already runs on the VPS (or Vercel) and at what address, and whether the Apple/Google
Wallet keys and SMTP are set up.

### Next steps

Owner-side setup before launch (detailed in `README.md` section 8, in this order):

1. Supabase: run every file in `supabase/migrations/` in name order, make the owner super admin
   (`insert into public.platform_admins ...`), start the scheduler (`select private.start_campaign_scheduler('https://…')`).
2. Domain: `yamouri.io` (bought, at Hostinger). 3. Put the app on the VPS with `deploy/VPS.md` (replaces Vercel).
4. Apple Developer: Pass Type ID + certificate (after the final domain is chosen: Apple cards remember their URL).
5. Google Wallet: issuer + service account, then "Request publishing access".
6. SMTP (Resend/Brevo) in Supabase; then optionally the bilingual login-code email and turning **Confirm email** back on.
7. A native Darija speaker reviews `messages/ar.json`.

Code not built yet (only when the owner asks):

- **Online payment (CMI):** the plug-in point and the exact steps are at the top of `src/lib/billing/online-payment.ts`.
  Payments are recorded by hand in `/admin` today.
- **Login code:** already supported behind `NEXT_PUBLIC_LOGIN_WITH_CODE=true` + `supabase/templates/login-code.html`;
  needs SMTP first.

## 3. Tech stack

- **Next.js 16.5.1** (App Router, `cacheComponents: true`, `partialPrefetching: true`, Turbopack), **React 19.3**,
  TypeScript 5. This Next.js differs from older training data: **read `node_modules/next/dist/docs/` before writing
  Next.js code** (see `AGENTS.md`). Middleware is `src/proxy.ts` (exported `proxy` function).
- **Supabase** (Postgres + Auth + Storage) via `@supabase/ssr` / `@supabase/supabase-js`. Only the **publishable/anon key**.
- **next-intl 4** for languages; **Tailwind CSS 4** + shadcn/ui (new-york, RTL) + `radix-ui`, `lucide-react`, `sonner`.
- **zod 4** for validation; `passkit-generator` + `node-forge` (Apple), `jose` (Google JWT), `qrcode`, `jsqr`, `sharp`.
- **Vitest 5** for unit tests; plain SQL check scripts for the database.
- Node.js 22+. Fonts self-hosted via `@fontsource`.
- **Hosting: the owner's Hostinger VPS**, in Docker behind the VPS's Traefik (`Dockerfile`, `deploy/docker-compose.yml`,
  `deploy/update-docker.sh`; Let's Encrypt https by Traefik). `deploy/` also keeps a plain-VPS variant (nginx + systemd:
  `nginx-yamouri.conf`, `yamouri.service`, `update.sh`), not used on this VPS. Guide: `deploy/VPS.md`.
  The README still describes Vercel; the VPS replaces it.

## 4. Commands

```bash
npm ci                    # install (fresh clone)
npx next typegen          # generate route types (PageProps, LayoutProps, RouteContext) — needed before typecheck
npm run dev               # http://localhost:3000 (needs .env.local, copy from .env.example)
npm run check             # lint + typecheck + unit tests (run before every commit)
npm test                  # unit tests only
npm run build             # production build (needs Supabase env vars)
scripts/check-db.sh postgres://postgres@localhost:5432/postgres   # DB security checks, THROWAWAY server only
```

In a cloud container, Postgres 16 is installed but stopped: `pg_ctlcluster 16 main start`, then run the script as the
`postgres` user (`su postgres -c "bash scripts/check-db.sh postgres:///postgres"`). Never point it at the real Supabase.

## 5. Gotchas

- **Typecheck fails on a fresh clone** with `Cannot find name 'PageProps' / 'LayoutProps' / 'RouteContext'`: these are
  global types generated by Next.js. Run `npx next typegen` (or `next dev` / `next build`) first.
- `next dev` rewrites the managed blocks in `AGENTS.md`; committing them keeps the tree clean.
- The server Supabase client calls `cookies()` and `io()` (from `next/cache`) so pages using it are rendered per request
  under Cache Components. Follow the same pattern for new data access.
- Wallet cards run in **test mode** when the Apple/Google env vars are missing or partial; the dashboard lists what is
  wrong. Live updates/notifications only work on an `https://` address (not localhost).
- Camera scanning needs a secure context (`localhost` or `https`).
- **Self-hosting:** start with `next start -H localhost`, never `-H 127.0.0.1`: with 127.0.0.1 the next-intl rewrite
  (`/` → `/ar-MA`) is treated as external and loops (`Failed to proxy http://localhost:3210/ar-MA/ar-MA/...`).
  The app listens on port **3210** (3000 is Chatwoot's on the VPS). nginx must point to `http://localhost:3210`, rewrite the app's redirects (`proxy_redirect`), and not buffer
  (`proxy_buffering off`, pages stream). `NEXT_PUBLIC_SITE_URL` is required on the VPS, and `NEXT_PUBLIC_*` values are
  built in: change one → rebuild (`deploy/update.sh`).

## 6. Code map

```
src/proxy.ts                       language + session refresh + login redirects (first gate only)
src/i18n/                          locales ar-MA (default, no prefix) / fr-MA (/fr)
messages/ar.json, messages/fr.json ALL user-facing text; a test enforces identical keys
src/config/theme.ts                ALL colors and fonts
src/config/pricing.ts              offers: monthly 150 DH, yearly 900 DH (1 800 crossed out), trialDays: 7
src/app/[locale]/                  pages: landing (/), signup, login (+ new-password, callback), onboarding,
                                   [slug] (public customer page), dashboard/*, admin
src/app/[locale]/dashboard/        card, qr, scan, team, campaigns, stats, customers, pay, blocked (+ merchant-gate.ts)
src/app/api/                       wallet (apple .pkpass, google link, icon), passkit (Apple web service),
                                   qr (PNG/SVG), cron/campaigns (called by pg_cron with a DB-held secret)
src/app/auth/                      confirm (email link), callback (Google OAuth)
src/lib/data/                      reads from Supabase (merchant, public-card, campaigns, stats, team, admin)
src/lib/validation/                zod schemas (auth, slug, phone, merchant, join, campaign, team, billing)
src/lib/wallet/                    Apple + Google card building, settings (test/live), updates, push
src/lib/loyalty/                   stamp/reward rules, card lookup (QR, card number, phone)
src/lib/billing/                   access (paid-until), bank details, support contact, online-payment stub
src/lib/auth/                      login helpers (errors, Google, link callback, safe `next` paths, owner name)
src/lib/supabase/                  server / browser / public / proxy clients + generated database.types.ts
src/components/                    ui (shadcn), landing, auth, card-designer, card-preview, wallet, billing, layout
supabase/migrations/               the schema, one dated file per change (7 files so far, last 20261216000000)
supabase/checks/                   SQL security checks run by scripts/check-db.sh
supabase/templates/login-code.html bilingual login email (for later, needs SMTP)
public/brand/                      Yamouri logo, "Y" icon (favicon + default wallet icon), OG image
```

## 7. Database (Supabase)

- Tables (`public`): `merchants`, `merchant_users` (role `owner`/`staff`), `staff_invites`, `platform_admins`,
  `loyalty_programs`, `customers`, `passes`, `visits`, `reward_redemptions`, `apple_device_registrations`,
  `campaigns`, `campaign_sends`, `payments`. Plus `private.scheduler_settings`.
- Enums: `plan_code` (`monthly`, `yearly`), `merchant_status` (`active`, `suspended`), `payment_method`
  (`bank_transfer`, `cash`, `online`), `campaign_type` (`manual`, `birthday`, `slow_day`).
- **Row Level Security on everything.** Multi-step or privileged writes go through `security definer` functions in
  `public` (RPC: `create_merchant`, `join_program`, `add_stamps`, `redeem_reward`, `undo_visit`, `send_offer_now`,
  `admin_record_payment`, …) with helpers in the `private` schema (`private.is_active`, `private.apply_payment`,
  `private.campaign_tick`, …).
- **The app never uses the Supabase secret/service_role key.** Do not add it.
- `src/lib/supabase/database.types.ts` is the typed schema: update it when a migration changes tables or functions.

## 8. Rules to follow

1. **No user-facing text in code.** Add every sentence to both `messages/ar.json` and `messages/fr.json`
   (same key). Darija is written in Arabic script, as Moroccans write it.
2. **RTL first.** Use logical CSS (`ms-`/`me-`, `ps-`/`pe-`, `start`/`end`), never left/right for layout.
3. **Colors/fonts only in `src/config/theme.ts`; prices/trial only in `src/config/pricing.ts`.**
4. **Database changes = a new migration file** `supabase/migrations/YYYYMMDDhhmmss_name.sql` (next date after the
   last one). Never edit an old migration: the owner runs each file once, by hand, in the Supabase SQL Editor, in
   name order, possibly on a live site — so migrations must be **additive and safe to run on existing data**.
   Add matching checks in `supabase/checks/` and run `scripts/check-db.sh`. Tell the owner which file to run.
   Update `database.types.ts` and the README test section.
5. **Security:** every action checks membership/role in the database, not only in the UI. Staff can only scan.
   Write actions that can be retried carry a request id (no double stamps / double payments).
6. **Secrets** (Apple/Google keys, bank details) only from env vars, server-only (`import "server-only"`), never
   `NEXT_PUBLIC_`, never in code, never shown on public pages. New settings go in `.env.example` with a comment.
7. Validate all input with zod (`src/lib/validation/`) and add unit tests next to the code (`*.test.ts`).
8. Run `npm run check` (and the DB checks when SQL changed) before committing.
9. Code comments: plain English, explain *why*, readable by a non-developer (the existing style).

Business rules already implemented (keep them consistent):

- Card: 2–20 stamps; 1–10 stamps per visit; extra stamps carry over after a reward; undo within 10 minutes, not after a reward.
- One email = one business. Staff join only with a login that proves the email (email link, reset link, Google).
- Campaigns: max 3 manual offers per day, 150 characters, sending hours 08:00–22:00 Morocco time
  (`Africa/Casablanca`), never more than 2 hours late, up to 5 slow-day messages, birthday once a year
  (29 Feb → 28 Feb). pg_cron runs `private.campaign_tick()` every 10 minutes.
- Billing: 7-day trial for new businesses; access ends when `paid_until` has passed or the business is suspended.
  A blocked business's customer cards keep working; new stamps, offers and sign-ups stop. `/dashboard/pay` stays open.

## 9. Working with the owner

- The owner is **not a developer** and writes in Arabic/Darija: answer in their language, plain words, step by step.
- They do Supabase/Hostinger/Apple/Google setup themselves by following `README.md`; keep it updated (setup, a manual test
  section per feature, the pre-launch checklist) whenever behaviour or setup changes.
- Never ask for, or accept, secrets in chat.
- Flow: PC → GitHub → Hostinger VPS (`git pull` on the VPS, then build and restart). Never edit code directly on the VPS.
- Git: work on a `claude/*` branch, one PR per feature, the owner merges into `main`. Commit messages: short title,
  bullet-point body describing what changed for the user.
