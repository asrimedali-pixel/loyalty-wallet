# Put Yamouri online on the Hostinger VPS

Workflow: **PC → GitHub (`main`) → VPS**. The VPS only pulls from GitHub; nobody edits code on it.

This guide is written for the owner **and** for Claude running on the VPS. The domain is **`yamouri.io`**
(bought at Hostinger), with `www.yamouri.io` as a second name.

> **For Claude on the VPS:** read `CLAUDE.md` first. Do step 0 and report what you find before changing anything.
> Never ask the owner to paste secrets (keys, passwords, bank details) in the chat: they type them into
> `.env.local` themselves (step 4). Ask before stopping or replacing anything that already runs on the VPS.

## ملخص بالدارجة

1. فـ Hostinger، الدومين خاصو يشير للـ IP ديال الـ VPS (الخطوة 1).
2. فالـ VPS كنثبتو Node.js وnginx، كنسحبو المشروع من GitHub، وكنشغلوه (الخطوات 2 حتى 7).
3. كنزيدو https بشهادة مجانية (الخطوة 7)، ومن بعد كنبدلو العنوان فـ Supabase وGoogle (الخطوة 8).
4. من بعد، كل تحديث: من البيسي `git push` ← دمج فـ `main` ← فالـ VPS `sudo bash deploy/update.sh`.

---

## 0. Look first (nothing changes)

```bash
cat /etc/os-release | head -3      # expected: Ubuntu 22.04 or 24.04
free -h && df -h /                 # RAM (2 GB+ is comfortable for the build) and free disk (5 GB+)
ss -tlnp | grep -E ":(80|443|3000|3210)\b" || echo "ports 80, 443, 3000, 3210 free"
nginx -v; node -v; git --version   # what is already installed
curl -s https://api.ipify.org; echo  # the VPS public IP
```

If ports 80/443 are already used (another site, a control panel such as CloudPanel, Coolify, OpenLiteSpeed or a
Docker proxy), **stop and tell the owner**: the steps below assume a plain nginx, and the site must be added to
what is there instead.

### This VPS already runs Chatwoot (Docker) — keep it working

The owner's VPS (`srv2191070.hstgr.cloud`, IP `2.25.21.138`, Ubuntu 24.04, KVM 4) was set up by Hostinger with the
**Chatwoot** app, in Docker. Chatwoot uses port **3000**: that is why Yamouri uses **3210**. Never stop, remove or
change the Chatwoot containers. See who holds the web ports:

```bash
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}'
ss -tlnp | grep -E ':(80|443)\b'
```

- **80 and 443 free** (Chatwoot only on 3000): follow this guide as written. The nginx site only answers for
  `yamouri.io` / `www.yamouri.io`; in step 7, **don't** delete `sites-enabled/default` if it serves Chatwoot.
- **80/443 held by a host nginx** that serves Chatwoot: keep it, just add the Yamouri site file next to Chatwoot's
  (step 7, without deleting anything).
- **80/443 held by a Docker proxy** (Traefik, Caddy, nginx-proxy… in front of Chatwoot): don't install a second
  program on 80/443, and skip steps 2 to 7. **This is the owner's VPS** (found 2026-12-16): Chatwoot's Traefik
  (`chatwoot-traefik-1`, config in `/root/chatwoot`) holds 80/443 and finds apps by their Docker labels, with https
  from Let's Encrypt (`certresolver=letsencrypt`). Several other apps run behind it (`chat.`, `n8n.`, `kassa.`,
  `nouba.`, `fidelite.`, `modakira.yamouri.io`, `api.grilladelegout.com`): never stop or change them.
  See "VPS with Traefik (Docker)" below.

### VPS with Traefik (Docker): how Yamouri runs on the owner's VPS (live since 2026-12-16)

Yamouri runs as its own container `yamouri_app` (built from `Dockerfile`), on Traefik's `web` network, with the labels
in `deploy/docker-compose.yml` (`yamouri.io` → the app; `www.yamouri.io` → redirect to `yamouri.io`). Traefik and the
other apps are not touched. No nginx, Node.js or certbot on the host. Port 3210 and the systemd service are not used here.

```bash
git clone https://github.com/asrimedali-pixel/loyalty-wallet.git /docker/yamouri
# .env.local: copied from the PC with scp (never through a chat), then:
#   NEXT_PUBLIC_SITE_URL=https://yamouri.io   and   chmod 600 /docker/yamouri/.env.local
bash /docker/yamouri/deploy/update-docker.sh   # build the image, start the container, check it answers
```

Every update after that: `bash /docker/yamouri/deploy/update-docker.sh` (instead of `deploy/update.sh` in step 9).
Logs: `docker logs yamouri_app --tail 100`. DNS (hPanel): `A @ → 2.25.21.138`, `CNAME www → yamouri.io`.

If the VPS has less than 2 GB of RAM, add swap so `npm run build` doesn't run out of memory:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 1. Point the domain to the VPS (owner, in hPanel)

Hostinger **hPanel → Domains → yamouri.io → DNS / Nameservers → DNS records**:

| Type | Name | Points to | TTL |
|---|---|---|---|
| A | `@` | the VPS IP (step 0) | 3600 |
| CNAME | `www` | `yamouri.io` | 3600 |

Delete an older `A @` or `CNAME www` record that points somewhere else (for example Hostinger's parking page).
Check from the VPS (can take from a few minutes to a few hours):

```bash
getent hosts yamouri.io www.yamouri.io   # both must show the VPS IP
```

## 2. Install the tools

```bash
apt update && apt install -y git nginx certbot python3-certbot-nginx curl
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
node -v   # v24.x (the app needs 22 or newer)
```

## 3. Get the project from GitHub

The repository is public: no key needed to download it.

```bash
adduser --system --group --home /home/yamouri yamouri
mkdir -p /var/www && git clone https://github.com/asrimedali-pixel/loyalty-wallet.git /var/www/loyalty-wallet
chown -R yamouri:yamouri /var/www/loyalty-wallet
```

## 4. Settings (owner types them, never in a chat)

```bash
cd /var/www/loyalty-wallet
sudo -u yamouri cp .env.example .env.local
chmod 600 .env.local
nano .env.local
```

Fill in at least (the comments in the file say where each value comes from):

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL=https://yamouri.io` (**required** on the VPS: there is no Vercel address to fall back on)
- `SUPPORT_WHATSAPP`, `SUPPORT_EMAIL`, the `PAYMENT_*` bank details if you want them shown
- Apple/Google Wallet values later (README section 9); empty = test mode

Save with `Ctrl+O`, `Enter`, `Ctrl+X`. `NEXT_PUBLIC_*` values are built into the site: after changing one, run the
update script (step 9) so the site is rebuilt. Other values only need `systemctl restart yamouri`.

## 5. Build

```bash
cd /var/www/loyalty-wallet
sudo -u yamouri -H npm ci --no-audit --no-fund
sudo -u yamouri -H npm run build
```

## 6. Run it as a service

```bash
cp /var/www/loyalty-wallet/deploy/yamouri.service /etc/systemd/system/yamouri.service
systemctl daemon-reload && systemctl enable --now yamouri
systemctl status yamouri --no-pager
curl -sI http://localhost:3210/ | head -1   # HTTP/1.1 200 (or 307)
```

## 7. nginx + https

```bash
DOMAIN=yamouri.io
cd /var/www/loyalty-wallet
sed "s/YOUR_DOMAIN/$DOMAIN/g" deploy/nginx-yamouri.conf > /etc/nginx/sites-available/yamouri
ln -sf /etc/nginx/sites-available/yamouri /etc/nginx/sites-enabled/yamouri
rm -f /etc/nginx/sites-enabled/default        # only if nothing else uses it (step 0)
nginx -t && systemctl reload nginx
certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --redirect -m OWNER_EMAIL --agree-tos -n
```

Certbot renews the certificate by itself. Open `https://yamouri.io`: the Yamouri home page must show.

Firewall: if `ufw` is active, allow the web without closing SSH: `ufw allow OpenSSH && ufw allow 'Nginx Full'`.
Also check the firewall in **hPanel → VPS → Security → Firewall** lets ports 80 and 443 in.

## 8. Tell Supabase and Google the new address (owner)

1. **Supabase → Authentication → URL Configuration:** Site URL = `https://yamouri.io`; Redirect URLs: add
   `https://yamouri.io/**` (and `https://www.yamouri.io/**`).
2. **Supabase → SQL Editor:** if not done yet, run every file of `supabase/migrations/` in name order (README section 2).
   Then start (or move) the automatic campaign sending to the new address:

   ```sql
   select private.start_campaign_scheduler('https://yamouri.io');
   ```

3. **Google login** (if switched on, README 2a): Google Cloud → Clients → Yamouri → **Authorized JavaScript origins**:
   add `https://yamouri.io`. Branding → Authorized domains: add `yamouri.io`.
4. Test: sign up, create a card, open the public page on a phone, scan, send an offer (README sections 4 to 4g).

## 9. Every update after that

1. On the PC: change, `npm run check`, commit, `git push`, and merge the pull request into `main` on GitHub.
2. On the VPS:

   ```bash
   sudo bash /var/www/loyalty-wallet/deploy/update.sh
   ```

   It pulls `main`, installs, builds, restarts and checks the site answers. If someone changed files on the VPS, it
   stops instead of overwriting them. If the build fails, it stops before restarting; fix the code on the PC, push,
   and run it again (the site may be unavailable until then, so always run `npm run check` on the PC first).

If a migration was added (`supabase/migrations/`), run that file in the Supabase SQL Editor too (the pull request says so).

## When something goes wrong

```bash
systemctl status yamouri --no-pager        # is the app running?
journalctl -u yamouri -n 100 --no-pager    # app errors (e.g. "Missing or invalid settings")
nginx -t; tail -n 50 /var/log/nginx/error.log
certbot certificates                        # https certificate and its expiry date
```

- "502 Bad Gateway": the app is not running → `journalctl -u yamouri`.
- Pages never load and the log says `Failed to proxy http://localhost:3210/ar-MA/ar-MA/...`: the service must start
  with `-H localhost` (as in `deploy/yamouri.service`), never `-H 127.0.0.1`.
- Login link or Google sends back to `localhost` or the old address → step 8, and `NEXT_PUBLIC_SITE_URL` + rebuild.
- Apple/Google Wallet cards remember the address they were made on: pick the final domain **before** real customers
  add cards (README section 9).
