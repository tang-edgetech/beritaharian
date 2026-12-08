# Business Websites: Plan

A low-cost website for Melaka businesses, hosted on Cendol Satay. The owner buys no domain, server or developer time:
they pick a template, fill in their details (most come from their listing), and we host it, approve it and show the numbers.

## Decisions (agreed 7 Dec 2026)

| Topic | Decision |
| --- | --- |
| Address | A path on our site, e.g. `cendolsatay.my/site/kedai-ali`. Subdomain or own domain later, as a paid extra. |
| Ranking | Normal lists stay fair (the existing rule). Higher tiers get places in a clearly labelled **Featured** strip, ordered by tier. |
| Billing | Shown as a day rate ("from RM1 a day"), invoiced monthly through the existing plans and subscriptions. |
| Content | The owner edits in My Business; admin approves before it goes live. Admin can also fill it in for clients who send their details by WhatsApp. |

## What already exists and gets reused

- **Businesses**: listing details, hours, locations, photos, contacts, reviews, Google rating (`app/Models/Directory`).
- **Billing**: `Plan` (monthly/yearly, with `features`), `Subscription`, `Invoice`, `Payment`, gateways (`app/Models/Billing`).
  Today's plans are Free, Basic RM29, Pro RM79 and Premium RM199 a month.
- **Promotions**: ad slots and placements (paid per day), home and section banners, the marquee.
- **My Business**: one route per tab: Details & Hours, Photos, Reviews, Plan, Promote, Invoices, Stats.
- **Stats**: page views and contact taps (`PlaceViewCounter`, `ContactLink`).

## Tiers (prices adjustable in admin)

Website perks are added to the existing plans as new `features`, so nothing new is needed for billing.

| Plan | Monthly | Shown as | Website |
| --- | --- | --- | --- |
| Free | RM0 | | Listing only, no website |
| Basic | RM29 | about RM1 a day | One-page site, 2 starter templates, up to 5 sections |
| Pro | RM79 | about RM2.60 a day | All templates, up to 10 sections, gallery, promotions section, site stats |
| Premium | RM199 | about RM6.60 a day | Everything in Pro, extra pages (e.g. Menu, Gallery), Featured strip, tier 2 |
| Signature (new) | RM299 | about RM10 a day | Everything in Premium, top of the Featured strip, one design review a month |

**Custom layout**: a one-off quote, billed as a normal invoice. Admin can rearrange sections and adjust colours beyond what the template allows.

New plan `features` keys:
- `website` (bool)
- `site_templates` (`starter` | `all`)
- `site_sections` (int)
- `site_pages` (int)
- `site_stats` (bool)
- `featured_tier` (0–3; 0 = not featured)

## Templates

Each template is a set of web components plus a section list. The first four:

1. **Warung**: food stalls, cafes and restaurants. Menu with prices, opening hours first.
2. **Kedai**: shops and retail. Products, promotions and directions.
3. **Servis**: services such as plumbers, salons and workshops. Services list, areas covered, WhatsApp quote button.
4. **Venue & Acara**: halls, homestays and event organisers. Gallery, packages, booking enquiry.

Sections owners can turn on, reorder and fill in:
- Hero (picture, name, tagline, main button)
- About
- Menu / Products / Services (name, price, photo)
- Gallery
- Promotions (pulls in their live banners and placements)
- Hours & Map (from the listing)
- Reviews (from the listing, read-only)
- FAQ
- Contact (WhatsApp, call, email, socials)

Each template offers a few colour presets. Content can be in English, Bahasa Melayu and Chinese; empty languages fall back to English.

## Build phases

### Phase 1: Data and API (backend)
- **New tables:**
  - `business_sites`: business, template, colour preset, status (`draft` / `in_review` / `live` / `suspended`), draft content (JSON), published content (JSON), review note, published_at.
  - `site_templates`: key, name, minimum plan, active flag, preview picture, position.
- **Public API:** `public/sites/{slug}` returns published content only.
- **Owner API:** read and save the draft, choose a template, submit for review. Limits are checked against the plan's features.
- **Admin API:** list (filters, sort, bulk approve/suspend), approve or reject with a note, edit, and manage templates.
- **Lapsed plans:** when the subscription lapses, a past-due grace period applies first, then the site is taken offline (`suspended`) and the listing stays.
- **Tests:** plan limits, review flow, lapse/suspend, public output.

### Phase 2: Owner editor (web, My Business)
- **New "Website" tab** with its own routes:
  - `/website` shows status and statistics.
  - `/website/template` is for picking a template.
  - `/website/content` has one panel per section.
  - `/website/preview` shows a live preview at phone and desktop width.
- **Pre-filled from the listing:** name, photos, hours, contacts. Listing fields are not entered twice.
- **Upgrade prompt:** when a feature needs a higher plan, the prompt links to the Plan tab.

### Phase 3: Public site pages (web)
- **Page:** `/[lang]/site/[slug]` is rendered by the template's components.
- **Search and sharing:** metadata, sharing image and a sitemap entry.
- **Footer:** a small "Hosted on Cendol Satay" line.
- **Linking:** the place page gets a "Visit Website" button.
- **Caching:** cached, and refreshed when admin approves a change.

### Phase 4: Admin panel
- **Websites listing:** tabs for In Review / Live / Suspended / All, with filters, sort, pagination and bulk actions.
- **Review screen:** draft and live side by side, with approve or reject in a confirmation popup.
- **Templates:** a Templates page to switch templates on or off and set their minimum plan.
- **Custom layout requests:** a queue where admin turns a request into a quote invoice.

### Phase 5: Featured strip
- **Where:** a labelled "Featured" strip on `/business` and on each sector page.
- **Who:** businesses whose plan has `featured_tier` above 0, ordered by tier and then rotated fairly within a tier.
- **Fair lists:** the normal lists and search keep their current fair order.

### Phase 6: Website statistics
- **What is counted:** site visits, taps (WhatsApp, call, directions) and the most-viewed sections, by day.
- **Where it shows:** in the owner's Stats tab and in admin.

## Phase 7: one profile, two kinds of website (done)
Decided instead of subdomains and custom domains. Every business keeps a single profile page
(`/places/{sector}/{slug}`), and its big button leads to one of two places:
- **Official Website** (audience B: established businesses with their own domain). The owner types the link under
  My Business › Listing. A new or changed link stays hidden until staff check it (admin › Places, "Own Website"
  filter, a notice and the menu count; Approve Link or Remove Link on the place, or a bulk approve). Links staff type,
  links that came with an approved suggestion, and links already on the map count as checked. It opens in a new tab and
  keeps the referrer, so owners see our visitors in their own analytics; on a paid plan the link is marked
  `rel="sponsored"`. Taps are counted (Official Website taps in the owner's stats, also part of contact taps).
- **Landing page** (audience A: small businesses who want exposure fast). The hosted website at `/site/{slug}`
  (phases 1–6), shown as its own full page with a "Back to Profile" bar on top.
- When a business has both, the owner chooses which one the button opens (own website by default).

No DNS, SSL or hosting work is needed. Subdomains stay possible later if owners ask for them.

## Not in this plan (later, paid extras)
- Subdomain (`kedai-ali.cendolsatay.my`) or the client's own domain hosted here. Put aside in favour of phase 7;
  needs wildcard DNS and SSL if it comes back.
- Online ordering or booking with payment.
- A drag-and-drop page builder. Templates plus reorderable sections cover the first release.

## Open points
- Final prices, and whether Signature is added or Premium is raised instead.
- Whether yearly billing gets a discount (e.g. 2 months free).
- How long the grace period lasts before a lapsed site goes offline (suggested: 7 days).
