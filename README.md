# Cendol Satay

Melaka news, business directory and civic reports. One Laravel API serves the public site, the admin panel and (later) the mobile app.

| Folder | What it is | Local address |
| --- | --- | --- |
| `backend/` | Laravel 13 API (`/api/v1`), MySQL/MariaDB | http://localhost:8000 |
| `web/` | Public site, Next.js 16 + Tailwind | http://localhost:3000 |
| `admin/` | Admin panel, Next.js 16 + Tailwind + shadcn/ui | http://localhost:3001 |
| `packages/ui/` | Design tokens (colours, fonts) shared by both front ends | |
| `packages/api-client/` | Typed API client shared by web, admin and later mobile | |
| `brand/` | Logo files and their source (`logo-source.html`) | |
| `docs/` | Product blueprint | |

## First-time setup (Windows + XAMPP)

Needs PHP 8.3+, Composer, Node 22+, and XAMPP's MySQL/MariaDB running.

```powershell
# 1. API
cd backend
composer install
copy .env.example .env
php artisan key:generate
```

Create a database called `cendol_satay` (phpMyAdmin or `mysql -uroot -e "CREATE DATABASE cendol_satay CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"`), then in `backend/.env` set the `DB_*` values. The seeder creates the primary account, which signs in with the username **super-admin** and the default password **Admin@1234**. That password is only for the first sign-in: the admin asks for a new one straight away, then for two-step sign-in, and the launch check fails until it is changed. To start with your own instead, set these before seeding:

```
SEED_ADMIN_EMAIL=you@example.com
SEED_ADMIN_PASSWORD=choose-a-long-password
```

```powershell
php artisan migrate --seed
cd ..

# 2. Front ends (one install for both, from the repo root)
npm install
copy web\.env.example web\.env.local
copy admin\.env.example admin\.env.local
```

## Running it

Three terminals, from the repo root:

```powershell
npm run dev:api
npm run dev:admin
npm run dev:web
```

Sign in at http://localhost:3001 with `super-admin` (or the `SEED_ADMIN_*` email). Staff can sign in with their email, phone or username (set on their account in Admin › Users). Super admins must turn on two-step sign-in first (any authenticator app).

Locally, emails (sign-up codes, password resets) are written to `backend/storage/logs/laravel.log` instead of being sent. Set `MAIL_*` in `backend/.env` to send real email.

### Local preview at cendolsatay.local

To open the built site at `http://cendolsatay.local` (admin at `http://admin.cendolsatay.local`, API at `http://api.cendolsatay.local`), XAMPP's Apache forwards those names to the preview servers. One-time setup, in PowerShell **run as administrator**:

```powershell
Add-Content C:\Windows\System32\drivers\etc\hosts "`r`n127.0.0.1 cendolsatay.local admin.cendolsatay.local api.cendolsatay.local"
Add-Content C:\xampp\apache\conf\extra\httpd-vhosts.conf "`r`nInclude `"C:/xampp/htdocs/beritaharian/scripts/local/cendolsatay-vhost.conf`""
```

Then restart Apache in the XAMPP Control Panel. The site, admin and API must be built and started with those addresses (`NEXT_PUBLIC_API_URL=http://api.cendolsatay.local/api/v1`, `NEXT_PUBLIC_SITE_URL=http://cendolsatay.local`, and on the API `APP_URL`, `WEB_URL` and `CORS_ALLOWED_ORIGINS` to match), on ports 3130, 3131 and 8030 as in `scripts/local/cendolsatay-vhost.conf`.

## Checks

```powershell
npm run test:api
npm run typecheck
npm run lint
```

## Conventions

- **Class names:** every block gets a readable, hyphenated name before its Tailwind classes, e.g. `class="news-card is-breaking flex flex-col gap-3"`. States use `is-` / `has-`. No inline `style`, no CSS Modules (they hash class names), no `next/font` (same reason; fonts come from `@fontsource` via `packages/ui`).
- **Messages:** the API answers every error as `{ message, code }`. `message` is written for people and goes straight into a toast; `code` is for the front end to react to.
- **Pages over popups:** create/edit forms are full pages. Popups are only for confirmations.
- **Every tab is a route:** `/users/{id}/security`, `/settings/audit`, `/account/security`.
- **Listings:** use `admin/src/components/data-listing/data-listing.tsx`. It gives search, filters, sorting, bulk actions, per-page and pagination, all kept in the address bar.

## News

- **Newsroom** (admin › Newsroom): journalists write drafts, a verifier fact-checks (never their own story), an editor publishes or schedules. Breaking news can go live first as "Developing". Changes to a live story need a note; ticking "This corrects a fact" shows the note under the story.
- **Roles:** Journalist (`news.write`), Verifier (`news.verify`), Editor (`news.edit_any`, `news.publish`, `news.delete`, `news.categories`).
- **Pictures** are saved as three WebP sizes in `backend/public/media/` (back it up with the database).
- **Public site caching:** pages are cached for a minute. After a story changes, the API asks the site to refresh straight away. Set the same secret in `web/.env.local` (`REVALIDATE_SECRET`) and `backend/.env` (`WEB_REVALIDATE_SECRET`), and point `WEB_REVALIDATE_URL` at the site's `/api/revalidate`.
- **Sample stories for local testing** (never in production):

```powershell
php artisan db:seed --class=DemoNewsSeeder
```

## Places (Peta Melaka)

- **Public site:** every business has one page, `/business/{name}`, with tabs at `/reviews`, `/branches` and `/news`; lists are `/business/category/{category}` and `/business/directory`. `/map` has a list view (`/map/list`) and sights such as museums and parks (`/map/sights`). Signed-in readers write reviews, claim a business or add one (`/business/add`); owners manage their listing under `/my-business`.
- **Places is archived, not deleted:** `/places…` links forward (temporarily, 307) to the pages above. The rules and how to bring Places back are in `web/next.config.ts`.
- **New look:** shared pieces are in `web/src/components/design/` (folder card, icon row, ribbon, buttons) and the `headline` style in `packages/ui/src/headline.css` (Oswald and Noto Sans SC, weight 600). See them all at `/design`, which does not exist on the live site. Used on News, Alerts, Home, Businesses, Map and Events. The website is dark for everyone, whatever the device is set to (class `dark` on `<html>`); printed pages stay light.
- **Reader account:** the pages in `web/src/app/[lang]/(account)/` share one menu (`components/account/account-menu.tsx`); add a section there and give it its own page. `/profile` opens `/account`.
- **Page transition:** links made with `components/site/link.tsx` make the next page rise and fade in (`web/src/app/page-transition.css`). Filters (`scroll={false}`), the Back button and devices asking for less motion change page at once.
- **Scrolling on Home:** the opening scene (`web/src/components/home/opening/`) shows once at the start of a visit, with a "Hide for Today" checkbox (`when-to-show.ts`), and never when there is breaking news or the device asks for less motion. Card effects come from `ScrollEffect` in `web/src/components/motion/`; it downloads `gsap` only when needed. Keep it off alerts and stories. The approved draft is `docs/home-scroll-draft.html`.
- **Alerts that end by themselves:** each report type has "Alerts End by Themselves" in the admin (24 hours for floods, accidents, fire, safety, animals and other; never for road hazards, streetlights, drains and rubbish). A signed-in reader within the distance in Settings (3 km) who answers "Still There" or "Getting Worse" starts the time again. Locations are checked, never stored. The scheduler closes them every five minutes (`end-expired-alerts`).
- **Admin › Places:** places, sectors (each with its own detail fields), ownership claims, and review queues (to check, reported). Settings › Places sets the check-in distance, reviews per day and blocked words.
- **Roles:** Moderator (`directory.manage`, `directory.claims`, `reviews.moderate`). Owners get the Business owner role when their claim is approved.
- **Reviews need proof of a visit:** a check-in within 150 m shows at once; a receipt photo waits for a moderator. Receipts and claim documents are private (`backend/storage/app/private/directory/`); receipts are deleted 90 days after the check by the daily schedule.
- **Maps:** Leaflet with OpenStreetMap tiles, all in `packages/map` (`MapView`). Set `NEXT_PUBLIC_MAP_TILE_URL` to use another tile provider; the address search for staff is `backend/app/Services/Directory/Geocoder.php`. OpenStreetMap's free tiles are fine for testing and light use; move to a paid tile provider or Google Maps before heavy traffic.
- **Sample places for local testing** (never in production; every name ends in "(sample)"):

```powershell
php artisan db:seed --class=DemoPlacesSeeder
```

## Civic reports and alerts

- **Public site:** signed-in readers report from `/report` (pin on the map or "use my location", type, time, photos, videos, voice notes or PDFs) and follow their reports under `/account/reports`. Verified alerts are at `/alerts`: a live board with the last seven days, the most serious alert first, figures (`GET /public/alerts/summary`) and a map.
- **Admin › Reports:** the verifier queue (to check, waiting for reporter, checking, mine, alerts, decided), each report with overview, decide, evidence, alert, timeline, police handover and activity tabs. Incident types and Settings › Reports (limits, retention, reference prefix, default police station).
- **Roles:** Verifier (`incidents.view`, `incidents.verify`, `incidents.export`); Admin also has `incidents.types`. Nobody can decide a report they sent themselves.
- **Evidence:** original files are kept unchanged in `backend/storage/app/private/incidents/` (back it up with the database) with a SHA-256 taken on arrival, camera details and the uploader's IP. Every time staff open a file or download a pack it goes in the audit log. Files from rejected and withdrawn reports are deleted after the retention period (default 180 days) unless they were handed to the police.
- **Public alerts** show only what staff wrote and the blurred photos they upload. The reporter's own words, files and contact details never reach the public site; readers who tick "Hide my name" show as "A Cendol Satay reader".
- **Police handover:** the Handover tab builds a ZIP with a summary PDF, the original files and `manifest.txt` (check with `sha256sum -c manifest.txt`), and logs the officer, station and police report number.
- **Emails to reporters** link to the public site: set `WEB_URL` in `backend/.env`.
- **Sample reports for local testing** (never in production; every title ends in "(sample)"):

```powershell
php artisan db:seed --class=DemoIncidentsSeeder
```

## Finance (invoices and bookkeeping)

In the admin under **Finance**. Fill in **Settings › Company** (name, SSM number, address, bank account) before issuing real invoices; those details print on every document.

- Money is stored as whole sen (`RM 12.50` = `1250`) so totals never drift.
- Issued invoices, receipts and credit notes never change. Mistakes are fixed with a credit note or by voiding the invoice, and numbers never skip.
- PDFs come from `backend/resources/views/billing/` (dompdf, A4). Reports also export as CSV for the accountant.
- Expense bills are stored privately in `backend/storage/app/private/billing/`. Back this folder up with the database.
- The **Finance** role prepares and prints. Confirming payments, voiding and credit notes need the `billing.approve` permission.

### Online payments (Billplz and PayPal)

Invoices can be paid online next to bank transfer: FPX online banking (the payer picks their bank), cards, DuitNow QR and e-wallets (Touch 'n Go, GrabPay, ShopeePay, Boost) through **Billplz**, and **PayPal**. Both start in sandbox mode, which takes test money only.

1. Sandbox accounts: sign up at [billplz-sandbox.com](https://www.billplz-sandbox.com) (a separate account from live Billplz) and create a collection; for PayPal, create a sandbox app at [developer.paypal.com](https://developer.paypal.com) › Apps & Credentials.
2. Put the keys in `backend/.env` (`BILLPLZ_*`, `PAYPAL_*`, see `.env.example`). Leave `BILLPLZ_SANDBOX` and `PAYPAL_SANDBOX` as `true`.
3. In the admin, **Settings › Payments**: turn on online payment, tick the ways to pay, and check each gateway shows "Sandbox · test money".
4. Billplz must be able to reach the callback address shown there. On localhost it can't, but paying still works, because the payer's return to the site is signed and recorded too.

Going live needs your registered business: apply for live Billplz and PayPal business accounts, then swap in the live keys and set both `*_SANDBOX=false`. The launch check fails while online payment is on and a gateway is still in sandbox.

How it works: each "Pay online" press opens a checkout (`payment_checkouts`). The payment and its receipt are only recorded when the gateway confirms the money: Billplz with its signed callback or return, PayPal by being captured from the server. A repeat confirmation does nothing, and an abandoned checkout never blocks the invoice. If money arrives for an invoice that was voided in the meantime, the checkout is marked `review` and logged instead of being applied.

Staff see every attempt in **Finance › Online Payments** (tabs: Needs Review, Paid, Waiting for Payer, Not Paid, All). Every hour the scheduler (`online-payments-reconcile`) asks Billplz and PayPal about unpaid checkouts at least 15 minutes old, so a missed callback or a payer who closed the window after paying is still recorded. Checkouts with nothing after three days are marked expired. Staff can also press **Check Again** on one or many. Money marked "Needs Review" shows as a red count in the menu and a notice on Invoices. Someone with approval rights settles it: apply it to another open invoice of the same customer (recorded with a receipt), or mark it refunded or handled another way, with a note.

## Plans and promotions

- **Plans** (Admin › Finance › Plans): Free, Basic, Pro, Premium. Perks are more photos, a "Supporting business" badge, page-view and contact-tap stats, and a discount on promotions. Perks never change the order of places or reviews.
- **Promotion slots** (Admin › Finance › Promotion slots): a sponsored place on the home page, at the top of a Places section or an area, and one-line shout-outs. Each has a price per day and a number of bookings that can share a day. Everything paid shows with a "Sponsored" label.
- **The prices are placeholders.** Set real ones before taking orders. A new price applies to new orders and the next renewal.
- **How an order works:** the owner chooses a plan or books dates under `/business/{id}`. Bookings are checked by staff first (Admin › Finance › Promotions). An invoice is issued and emailed, the owner pays by bank transfer and uploads the slip, and Finance confirms the payment. The plan or booking then switches on by itself.
- **Renewals:** an invoice goes out 7 days before a plan ends. An unpaid renewal keeps the perks for 7 more days, then the listing goes back to Free. Overdue invoices get a reminder email. All of these are set in Settings › Billing.
- **Payment methods** go through one driver interface (`backend/app/Services/Billing/Drivers`). Bank transfer is the first; FPX, cards and e-wallets are added later as more drivers.
- **Roles:** `billing.plans` sets plans and prices. `placements.manage` checks and orders bookings; Finance and Moderator have it.
- **Sample plans and promotions for local testing** (never in production; needs the sample places first):

```powershell
php artisan db:seed --class=DemoSalesSeeder
```

## Security

- **Sign-in:** passwords (minimum length set in Settings › Security), an email code for new devices, and two-step sign-in (authenticator app with recovery codes). Every staff role needs two-step sign-in by default (Settings › Security). Failed sign-ins lock the account for a while.
- **"I am human" check:** Cloudflare Turnstile on sign-up, forgotten password, reports and new places. It is free; set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in `backend/.env` to switch it on (`.env.example` lists Cloudflare's test keys).
- **Virus scan:** files the public uploads are checked by ClamAV when `CLAMAV_SOCKET` is set. If the scanner is down, uploads wait rather than go through unchecked (`CLAMAV_FAIL_OPEN=false`). Ask your host whether ClamAV is available, or run it on a small VPS.
- **Readers' data (PDPA):** Account › Privacy lets readers download a copy of their data and close their account. Closing wipes their details and takes their reviews off the site. Reports already being handled stay with the team, without their name, until the normal clean-up. Staff and place managers are asked to contact an admin instead.
- **Sessions:** each device gets its own token that expires (12 hours by default). People can see and sign out their devices; admins can sign out anyone.
- **Admin access:** the admin API can be limited to office IP addresses (Settings › Security › Admin access). Your own address must be on the list, so you can't lock yourself out. Behind a proxy, load balancer or CDN, set `TRUSTED_PROXIES` in `backend/.env` so the real address is seen.
- **Records:** settings, roles, money and evidence actions go into the audit log. Every time staff open evidence it is logged.
- **Data:** report evidence is kept private and unchanged, with a SHA-256 fingerprint. Public photos are re-saved as new WebP copies, which drops camera and location details. Receipt photos and old report files are deleted on a timer.
- **Headers:** the API and both sites send `nosniff`, framing limits, a referrer policy and HSTS on HTTPS. Both sites also send a Content-Security-Policy that allows only the site, the API and its photos, OpenStreetMap tiles and Cloudflare Turnstile. Add a CDN or analytics host with `NEXT_PUBLIC_CSP_EXTRA_HOSTS`.
- **Checks:** run `composer audit` and `npm audit --omit=dev` before each release.

## Mobile app

See [`mobile/README.md`](mobile/README.md). The app uses the same API. Push notifications go through Expo; set `EXPO_ACCESS_TOKEN` in `backend/.env` when "enhanced push security" is turned on in the Expo account. Phones register at `POST /api/v1/devices`. Breaking news goes to every phone that asked for it, and report updates go to the reporter's own phones.

## Languages (English, Bahasa Melayu, 中文)

- **Addresses:** English pages are at the plain address (`/news/food`), Bahasa Melayu at `/ms/news/food`, Simplified Chinese at `/zh/news/food`. `web/src/proxy.ts` handles this and sends `/en/...` to the plain address. The language menu in the header switches the page, remembers the choice for plain links, and saves it to the reader's account so emails and app notifications follow. The app follows the phone's language (Malay or Chinese, otherwise English) unless the reader picks one under Account › Language / Bahasa / 语言.
- **Interface text:** written in English in the code as `t("Sign in")` (`useT()` in client components, `await getServerT()` on the server). The translations live in `web/src/i18n/ms|zh/*.ts` and `mobile/src/i18n/ms|zh/*.ts`, keyed by the English sentence; a sentence without a translation shows in English. `npm run i18n:check -w web` and `npm run i18n:check` in `mobile/` list anything missing in either language. Use the words in [`docs/glossary-ms.md`](docs/glossary-ms.md) and [`docs/glossary-zh.md`](docs/glossary-zh.md) (Malaysian Chinese usage).
- **API messages, emails and pushes:** the site and app send `X-Locale: ms` or `zh`. Error, validation and success messages come from `backend/lang/ms.json`, `zh.json` and `backend/lang/ms|zh/` (also keyed by the English), and emails and pushes go out in the reader's saved language. The admin always talks to the API in English.
- **Content:** staff write the English first, then optionally each translation: a story's **Bahasa Melayu** and **中文 (Chinese)** tabs (headline, summary, body), and BM and 中文 fields on categories, sectors, report types, plans, promotion slots, place descriptions and public alerts. A story shows in a language only when it has that language's headline and body; until then readers see the English with a short note, and search engines are pointed to the English page. `php artisan db:seed --class=MalayNamesSeeder` and `--class=ChineseNamesSeeder` fill the names of the built-in categories, sectors, report types and areas (they never overwrite).
- **Adding another language:** add it to `config/app.php` `locales`, `web/src/i18n/config.ts`, `mobile/src/i18n/config.ts` and `admin/src/lib/languages.ts`, then a dictionary folder on the site and app and a `backend/lang` file; the checkers list what's missing.
- **Sector details:** each detail field (e.g. "Halal", "Cuisine") has an optional "Translations" area in the admin sector form for its name, unit and each choice. Choice values stay English (saved on places and used in filter addresses); the public sectors, place pages and owner forms get `label`, `unit` and `option_labels` (value → text) in the reader's language, falling back to English. The two seeders also fill these for the built-in sectors.
- **Not translated yet:** notes already saved on report timelines, invoice PDFs, and the admin itself.

## Going live on cPanel

Three apps, each on its own subdomain with HTTPS (cPanel › SSL/TLS Status › Run AutoSSL):

| Address | App | cPanel set-up |
| --- | --- | --- |
| `api.yourdomain.my` | `backend/` | Subdomain whose document root is `backend/public` |
| `yourdomain.my` | `web/` | Setup Node.js App: application root `web`, startup file `server.js` |
| `admin.yourdomain.my` | `admin/` | Setup Node.js App: application root `admin`, startup file `server.js` |

**First time**

1. Clone the repo into your home folder (cPanel › Git Version Control, or `git clone` over SSH).
2. **API:** copy `backend/.env.example` to `backend/.env` and fill it in. `php artisan app:launch-check` lists everything still missing. Then:
   ```bash
   cd backend && composer install --no-dev -o && php artisan key:generate && php artisan migrate --force && php artisan db:seed --force
   ```
3. **Cron** (cPanel › Cron Jobs, every minute): `cd /home/USER/beritaharian/backend && php artisan schedule:run >> /dev/null 2>&1`. It sends emails, publishes scheduled stories, makes the nightly backup and tidies old files.
4. **Site and admin:** copy each `.env.example` to `.env.local` and set the live addresses. On the live site only, set `NEXT_PUBLIC_ALLOW_INDEXING=true`. Create the two Node apps above (Node 22), then run `bash scripts/deploy/deploy-frontends.sh`.
5. Sign in to the admin, turn on two-step sign-in, and fill in **Settings › Company** and **Settings › General** (contact email and phone show on the About and Privacy pages).

**Each update**

```bash
bash scripts/deploy/deploy-api.sh
bash scripts/deploy/deploy-frontends.sh
```

The API script pauses the API for a few seconds, installs packages, runs migrations, rebuilds caches, restarts the job runner and ends with the launch check.

## Launch checklist

`php artisan app:launch-check` checks the server settings, protection, backups, monitoring, company details and leftover sample data. Lines marked **fix** must be sorted first.

- **Backups:** every night at 02:00 the database and uploaded files go into one zip, encrypted with `BACKUP_ARCHIVE_PASSWORD`. Keep that password somewhere off the server, because without it the backups can't be opened. For a copy away from the server, create a bucket on Backblaze B2, Wasabi or Cloudflare R2, set `BACKUP_S3_*`, and set `BACKUP_DISKS=backups,offsite`. Backups are kept for about six months. Make one by hand with `php artisan backup:run`.
- **Restoring:** unzip with the password, import `db-dumps/*.sql.gz` into MySQL, put `storage/app/private` and `public/media` back, then run `php artisan optimize:clear`. Try it once on a spare database before launch.
- **Uptime:** point a free monitor (UptimeRobot, Better Stack) at `https://api.yourdomain.my/api/v1/health` and at the site's home page. Health answers `ok`, `warn` (the cron job, job queue or backups need a look) or `fail` (HTTP 503). With the `X-Health-Token: <HEALTH_TOKEN>` header it lists each check.
- **Errors:** crashes in the API, site, admin and app are written to `backend/storage/logs/` (`laravel-*.log` and `client-errors-*.log`). Set `SENTRY_LARAVEL_DSN` (free Sentry plan) to get them by email with details. Personal details and address query strings are never sent.
- **Search engines:** `/sitemap.xml`, `/news-sitemap.xml` (stories from the last two days, for Google News) and `/robots.txt` are made automatically. Add the site in Google Search Console and Bing Webmaster Tools and submit both sitemaps. Stories, places and the site itself carry schema.org data. Account and form pages are kept out of search.
- **Policies:** `/about`, `/standards`, `/privacy` and `/terms` (and their `/ms/...` versions) are linked from the footer, the sign-up forms and the app's Account tab. Before launch:
  - have a lawyer review all three language versions (the PDPA requires the privacy notice in Bahasa Melayu as well as English);
  - have native speakers read through the Bahasa Melayu and the Chinese across the site, app and emails;
  - check the promises in them still match how you work (a reply to corrections within two working days, how anonymous sources are handled).
- **Email:** set up SPF, DKIM and DMARC for the sending domain (cPanel › Email Deliverability), then send yourself a sign-up code to check.
- **App stores:** use `https://yourdomain.my/privacy` as the privacy policy link. The app's Account tab also offers "close my account", which Apple requires.
