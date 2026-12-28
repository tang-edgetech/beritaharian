# Cendol Satay Partner API

Version 1.0.0. For partner developers and for Cendol Satay staff.

The machine-readable description lives at `GET /api/v1/partner/openapi.json` (OpenAPI 3.1, no key needed). This guide explains the same thing in plain words.

## Overview

Cendol Satay is a news, alerts and places platform for Melaka. The Partner API lets approved platforms:

- **Read our news.** Published stories, with categories and areas. Scope `news:read`.
- **Read our alerts.** Public alerts that our staff verified (floods, road closures and the like). Scope `alerts:read`.
- **Read our places.** Business listings with details, contacts, photos, branches and opening hours. Scope `places:read`.
- **Send us stories.** Your stories go to our editors for review. Scope `news:write`.
- **Hear about changes.** We call your webhook when news or alerts change.

You only get the scopes we give you. Ask us if you need more.

## Getting Access

Our staff set you up in **Admin › Partners**. Here is what happens:

1. **We create your partner account.** Name, website and a contact person.
2. **We add your server IP addresses.** Single addresses (`203.0.113.10`) or CIDR ranges (`203.0.113.0/28`). IPv4 and IPv6 both work. Calls from any other address are refused. **An empty list means no access at all**, so send us your addresses first.
3. **We choose your scopes.** `news:read`, `alerts:read`, `places:read` and `news:write`.
4. **We issue a key.** It looks like this:

   ```
   cs_abcd1234efgh_<40 letters and digits>
   ```

   That is `cs_`, 12 lowercase letters or digits, `_`, then 40 letters or digits. **We show the key only once.** We keep only a hash of it, so we cannot look it up later. If you lose it, we issue a new one. Keys can have an expiry date, and we can revoke a key at any time.

Send the key in every call:

```
Authorization: Bearer cs_abcd1234efgh_0000000000000000000000000000000000000000
```

Keep the key on your server. Never put it in a browser or a mobile app.

**For staff:** you can see every call a partner makes (allowed or refused, with its code) on the partner's activity tab. Calls are kept for 60 days.

## Base URL and Versioning

```
https://api.cendolsatay.my/api/v1/partner
```

All examples below use this base URL. All answers are JSON.

This is version 1. Within v1 we may **add** fields, but we **never rename or remove** a field. Please ignore fields you don't know. Bigger changes will come as a new version (`/v2`).

## Authentication and Errors

We check every call in this order:

1. Is there a valid key? If not: `INVALID_KEY`.
2. Is the key still active? If not: `KEY_REVOKED` or `KEY_EXPIRED`.
3. Is your partner account active? If not: `PARTNER_SUSPENDED`.
4. Is the calling IP on your allowlist? If not: `IP_NOT_ALLOWED`.
5. Does your access include the scope this endpoint needs? If not: `SCOPE_MISSING`.

Every error has the same JSON shape:

```json
{
  "message": "Calls from this IP address are not allowed for your key. Ask Cendol Satay to add it to your allowed list.",
  "code": "IP_NOT_ALLOWED"
}
```

Validation errors add `errors`, with a list of messages per field:

```json
{
  "message": "Please check the highlighted fields.",
  "code": "VALIDATION_FAILED",
  "errors": {
    "canonical_url": ["canonical_url is required: the address of the story on your own site, so we can credit and link to it."]
  }
}
```

The `message` is written for people and may be translated (it follows `?lang=`). Your code should check `code`.

| Code | HTTP | What it means |
| --- | --- | --- |
| `INVALID_KEY` | 401 | No key, or a key we don't know. |
| `KEY_REVOKED` | 401 | The key was revoked. Ask us for a new one. |
| `KEY_EXPIRED` | 401 | The key passed its expiry date. Ask us for a new one. |
| `PARTNER_SUSPENDED` | 403 | Your access is paused. Contact us. |
| `IP_NOT_ALLOWED` | 403 | The calling IP is not on your allowlist. `GET /me` from an allowed server shows the IP we see. |
| `SCOPE_MISSING` | 403 | Your access does not include this endpoint's scope. |
| `NOT_FOUND` | 404 | Nothing with that id, slug or reference (or it is not public any more). |
| `VALIDATION_FAILED` | 422 | A field is missing or wrong. For a bad `updated_since` there is no `errors` object. |
| `TOO_MANY_REQUESTS` | 429 | Over the rate limit. Wait a minute. |
| `SERVER_ERROR` | 500 | Something broke on our side. Try again shortly. |

## Rate Limits

- **120 requests a minute per key**, across all endpoints.
- **20 story submissions a minute per key** (`POST /submissions`), on top of that.

Successful answers carry `X-RateLimit-Limit` and `X-RateLimit-Remaining` headers. If you get `429`, wait a minute before trying again. To fetch lots of data, use `per_page=50` and `updated_since`, and use webhooks instead of polling.

## Languages

Add `?lang=en`, `?lang=ms` or `?lang=zh`. The default is English (`en`). Unknown values also mean English.

- Category, area, alert type and place category names come in that language.
- A story comes in that language when we have a translation. Check `language` (what you got) and `languages` (what exists).
- An alert's title and summary come in that language only when our staff wrote both in it. Otherwise they are in English.
- The `url` of a story or place points to the page in that language.

## Pagination

Lists are paginated:

- `page`: page number, from 1.
- `per_page`: 1 to 50. The default is 20. Values outside that range are clamped.

Each list answer has `data` and `meta`:

```json
{
  "data": [ ... ],
  "meta": { "current_page": 1, "last_page": 7, "per_page": 20, "total": 132 }
}
```

`/categories` and `/areas` are not paginated.

## Keeping a Copy in Sync

News, alerts and places support two parameters for syncing:

- `updated_since`: only items changed at or after this time. Use ISO 8601 with a time zone, for example `2026-12-14T08:00:00+08:00`.
- `sort=updated`: oldest change first (by `updated_at`, then id), so you can page through without missing anything.

A simple loop:

1. Remember the latest `updated_at` you have stored.
2. Call `/news?updated_since=<that time>&sort=updated&per_page=50`.
3. Store each item. Follow `page` until `current_page` equals `last_page`.
4. Repeat every few minutes.

You will see the last item again on the next run (the filter is "at or after"). Store by `id` and that is harmless.

Lists only show items that are public now. When a story or alert is taken down, it simply drops out of the list. To remove your copy, listen to the `news.removed` and `alert.removed` webhooks, or check single items now and then (`404` means it is gone).

## Endpoints

| Method | Path | Scope |
| --- | --- | --- |
| GET | `/openapi.json` | none (no key) |
| GET | `/me` | any valid key |
| GET | `/news` | `news:read` |
| GET | `/news/{id or slug}` | `news:read` |
| GET | `/categories` | `news:read` |
| GET | `/areas` | `news:read` |
| GET | `/alerts` | `alerts:read` |
| GET | `/alerts/{ref}` | `alerts:read` |
| GET | `/places` | `places:read` |
| GET | `/places/{id or slug}` | `places:read` |
| POST | `/submissions` | `news:write` |
| GET | `/submissions` | `news:write` |
| GET | `/submissions/{id or external_id}` | `news:write` |

In the examples, `$KEY` holds your key and `$BASE` is `https://api.cendolsatay.my/api/v1/partner`. Responses are trimmed.

### GET /openapi.json

The OpenAPI 3.1 description of this API. No key needed.

```bash
curl "$BASE/openapi.json"
```

### GET /me

Who you are, your scopes, your key, the IP we see, and the webhook events your scopes allow. A good first call to test your setup.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/me"
```

```json
{
  "data": {
    "partner": { "id": "01JF3Y0000EXAMPLE000000000", "name": "Example News", "slug": "example-news" },
    "scopes": ["news:read", "alerts:read"],
    "key": { "name": "Production server", "expires_at": null },
    "your_ip": "203.0.113.10",
    "webhook_events": ["news.published", "news.updated", "news.removed", "alert.published", "alert.updated", "alert.resolved", "alert.removed"],
    "limits": { "requests_per_minute": 120, "stories_per_minute": 20 }
  }
}
```

### GET /news

Published stories written by Cendol Satay, newest first. Stories that came from partners are never included.

| Parameter | What it does |
| --- | --- |
| `lang` | `en`, `ms` or `zh`. |
| `category` | A category slug (see `/categories`). |
| `area` | An area slug (see `/areas`). A district also matches its localities. |
| `label` | `verified`, `developing` or `corrected`. |
| `updated_since` | Only stories changed at or after this time. |
| `sort` | `updated` for oldest change first. |
| `page`, `per_page` | Pagination. |

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/news?category=local&lang=en&per_page=2"
```

```json
{
  "data": [
    {
      "id": "01JF3Z8Q4X7K2M9N5P6R8S0T1V",
      "slug": "jonker-walk-night-market-returns",
      "url": "https://cendolsatay.my/news/local/jonker-walk-night-market-returns",
      "language": "en",
      "languages": ["en", "ms"],
      "title": "Jonker Walk night market returns this Friday",
      "summary": "More than eighty stalls are back after two weeks of repairs.",
      "label": "verified",
      "is_breaking": false,
      "is_promotion": false,
      "category": { "slug": "local", "name": "Local" },
      "area": { "slug": "melaka-tengah", "name": "Melaka Tengah" },
      "author": "Cendol Satay",
      "cover": {
        "thumb": "https://media.example.com/abc/thumb.webp",
        "card": "https://media.example.com/abc/card.webp",
        "large": "https://media.example.com/abc/large.webp",
        "alt": "Stalls on Jonker Walk at night",
        "caption": null,
        "credit": "Cendol Satay"
      },
      "reading_minutes": 2,
      "published_at": "2026-12-14T09:00:00+08:00",
      "updated_at": "2026-12-14T09:05:00+08:00",
      "corrected_at": null,
      "credit": "Cendol Satay"
    }
  ],
  "meta": { "current_page": 1, "last_page": 40, "per_page": 2, "total": 80 }
}
```

Notes:

- `label` is our truth label. It can be `null`.
- `is_promotion: true` means paid or promotional content. Please show it as such.
- `cover` can be `null`.

### GET /news/{id or slug}

One story with its body. Takes the story's `id` or `slug`. Accepts `lang`.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/news/jonker-walk-night-market-returns?lang=ms"
```

You get every field from the list, plus:

```json
{
  "data": {
    "id": "01JF3Z8Q4X7K2M9N5P6R8S0T1V",
    "title": "...",
    "body_html": "<p>The Jonker Walk night market reopens this Friday...</p><h2>Getting there</h2><ul><li>Park and ride</li></ul>",
    "body_text": "The Jonker Walk night market reopens this Friday...",
    "tags": ["jonker walk", "night market"],
    "sources": [{ "kind": "official", "label": "Melaka City Council", "url": "https://council.example.com/notice" }],
    "corrections": [{ "note": "Corrected the opening date.", "at": "2026-12-14T10:00:00+08:00" }]
  }
}
```

`body_html` is simple and safe. It only uses `p`, `h2`, `h3`, `ul`, `ol`, `li`, `blockquote`, `br`, `hr`, `strong`, `em`, `s`, `a` (with `rel="noopener"`) and `img` (our own pictures). Text is escaped.

### GET /categories

Our active news categories, in display order. Accepts `lang`.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/categories?lang=ms"
```

```json
{ "data": [ { "slug": "local", "name": "Tempatan" }, { "slug": "food", "name": "Makanan" } ] }
```

### GET /areas

Districts, each with its localities. Accepts `lang`.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/areas"
```

```json
{
  "data": [
    {
      "slug": "melaka-tengah",
      "name": "Melaka Tengah",
      "latitude": 2.1896,
      "longitude": 102.2501,
      "children": [ { "slug": "bandar-hilir", "name": "Bandar Hilir", "latitude": 2.1907, "longitude": 102.2497 } ]
    }
  ]
}
```

### GET /alerts

Public alerts, newest first. Only alerts our staff verified and published are here. **Alerts never include who reported them.**

| Parameter | What it does |
| --- | --- |
| `lang` | `en`, `ms` or `zh`. |
| `state` | `active` (default), `resolved` or `all`. |
| `type` | An alert type slug. Use `type[]=flood&type[]=fire` for several. |
| `severity` | `low`, `medium`, `high` or `critical`. Use `severity[]=` for several. |
| `area` | An area slug. A district also matches its localities. |
| `updated_since` | Only alerts changed at or after this time. |
| `sort` | `updated` for oldest change first. |
| `page`, `per_page` | Pagination. |

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/alerts?state=active&severity[]=high&severity[]=critical"
```

```json
{
  "data": [
    {
      "ref": "INC-2026-000123",
      "title": "Flash flood on Jalan Example",
      "summary": "Water up to knee level near the junction. Avoid the area until it clears.",
      "type": { "slug": "flood", "name": "Flood", "icon": "droplets", "color": "#2563eb" },
      "severity": "high",
      "state": "active",
      "area": { "slug": "melaka-tengah", "name": "Melaka Tengah" },
      "place": "Near the Jalan Example junction",
      "latitude": 2.1951,
      "longitude": 102.2489,
      "cover": null,
      "occurred_at": "2026-12-14T07:40:00+08:00",
      "published_at": "2026-12-14T08:05:00+08:00",
      "resolved_at": null,
      "expired": false,
      "expires_at": "2026-12-15T08:05:00+08:00",
      "updated_at": "2026-12-14T08:05:00+08:00",
      "url": "https://cendolsatay.my/alerts/INC-2026-000123"
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 1 }
}
```

In lists, `summary` is cut to about 180 characters.

`expires_at` is when an active alert ends by itself unless someone nearby confirms it again (`null`: it stays up until our team resolves it). When it does end that way, `state` becomes `resolved` and `expired` is `true`: nobody confirmed it any more, but our team has not checked that it is over.

### GET /alerts/{ref}

One alert by its reference number. Accepts `lang`. You get the whole `summary` and a `photos` list with every public photo. Faces and number plates in these photos are blurred.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/alerts/INC-2026-000123"
```

```json
{
  "data": {
    "ref": "INC-2026-000123",
    "summary": "Water up to knee level near the junction. ... (full text)",
    "photos": [ { "thumb": "https://media.example.com/p1/thumb.webp", "card": "...", "large": "...", "alt": "Flooded road", "caption": null, "credit": null } ]
  }
}
```

### GET /places

Places and business listings, sorted by slug.

| Parameter | What it does |
| --- | --- |
| `lang` | `en`, `ms` or `zh`. |
| `category` | A place category slug. A main category also matches its sub-categories. |
| `area` | An area slug. Matches places with any branch there. |
| `q` | Search words. |
| `updated_since` | Only places changed at or after this time. |
| `sort` | `updated` for oldest change first. |
| `page`, `per_page` | Pagination. |

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/places?category=food-drink&q=cendol"
```

```json
{
  "data": [
    {
      "id": "01JF3Z9ABCDEFGHJKMNPQRSTVW",
      "slug": "kedai-cendol-contoh",
      "url": "https://cendolsatay.my/places/dessert/kedai-cendol-contoh",
      "name": "Kedai Cendol Contoh",
      "category": {
        "slug": "dessert",
        "name": "Dessert",
        "color": "#16a34a",
        "icon": "ice-cream",
        "parent": { "slug": "food-drink", "name": "Food & drink" }
      },
      "area": { "slug": "bandar-hilir", "name": "Bandar Hilir" },
      "address": "1 Jalan Example, 75000 Melaka",
      "latitude": 2.1907,
      "longitude": 102.2497,
      "rating": 4.6,
      "review_count": 38,
      "logo": null,
      "updated_at": "2026-12-10T15:20:00+08:00"
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 1 }
}
```

`area`, `address`, `latitude` and `longitude` are those of the main branch. `rating` is `null` when there are no reviews.

### GET /places/{id or slug}

One place with everything. Accepts `lang`. You get every list field, plus:

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/places/kedai-cendol-contoh"
```

```json
{
  "data": {
    "id": "01JF3Z9ABCDEFGHJKMNPQRSTVW",
    "description": "Family-run cendol stall since 1985.",
    "details": [ { "key": "halal", "label": "Halal", "type": "boolean", "value": true, "display": "Yes" } ],
    "contacts": { "phone": "+60 6-000 0000", "facebook": "https://facebook.example.com/kedaicendol" },
    "official_website": null,
    "photos": [ { "thumb": "...", "card": "...", "large": "...", "alt": "Cendol bowl", "caption": null, "credit": null } ],
    "branches": [
      {
        "id": "01JF3ZA0000000000000000000",
        "label": "Main",
        "address": "1 Jalan Example, 75000 Melaka",
        "postcode": "75000",
        "area": { "slug": "bandar-hilir", "name": "Bandar Hilir" },
        "latitude": 2.1907,
        "longitude": 102.2497,
        "phone": "+60 6-000 0000",
        "hours_note": null,
        "is_primary": true,
        "open_now": true,
        "hours_today": "Open until 10:00 pm",
        "week": [
          { "day": 1, "name": "Monday", "periods": [ { "opens": "10:00", "closes": "22:00", "label": "10:00 am – 10:00 pm" } ] }
        ]
      }
    ]
  }
}
```

Notes:

- `details` are category-specific facts. `value` is the raw value; `display` is ready to show.
- `contacts` only includes `website` once our staff have checked it. The same goes for `official_website`.
- `week` runs Monday to Sunday. `day` is 0 for Sunday, 1 for Monday, and so on. `open_now` is `null` when we don't know the hours.

### POST /submissions

Send us one story. See [Sending Us Stories](#sending-us-stories) for the rules.

```bash
curl -X POST "$BASE/submissions" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "story-48213",
    "title": "Night market returns to Jonker Walk",
    "body": "<p>The Jonker Walk night market reopens this Friday after two weeks of repairs to the street. Traders say more than eighty stalls will be back.</p>",
    "canonical_url": "https://news.example.com/2026/12/jonker-night-market",
    "category": "local",
    "area": "melaka-tengah",
    "image_url": "https://news.example.com/images/jonker.jpg"
  }'
```

`201 Created` the first time we see this `external_id`:

```json
{
  "message": "Received. The story is waiting for an editor.",
  "data": {
    "id": "01JF40AB12CD34EF56GH78JK90",
    "external_id": "story-48213",
    "via": "api",
    "state": "in_review",
    "title": "Night market returns to Jonker Walk",
    "versions": 1,
    "error": null,
    "article": null,
    "received_at": "2026-12-14T09:30:00+08:00",
    "updated_at": "2026-12-14T09:30:00+08:00"
  }
}
```

`200 OK` when you send the same `external_id` again. The `message` tells you what happened:

- "Updated. The newsroom sees your latest version." (still in review)
- "Received. The newsroom has already decided on this story, so this version was kept for reference only."

If we can't use the story, you still get `201` or `200`, but with `"state": "failed"` and a reason in `error`. For example:

```json
{
  "message": "Received, but the story could not be used: The story body is too short (fewer than 20 words) to be a news story.",
  "data": { "state": "failed", "error": "The story body is too short (fewer than 20 words) to be a news story." }
}
```

Fix it and send the same `external_id` again.

### GET /submissions

Every story you sent us (by API or through your feed), most recently updated first. Supports `page` and `per_page`.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/submissions"
```

```json
{
  "data": [
    {
      "id": "01JF40AB12CD34EF56GH78JK90",
      "external_id": "story-48213",
      "via": "api",
      "state": "published",
      "title": "Night market returns to Jonker Walk",
      "versions": 2,
      "error": null,
      "article": { "id": "01JF41XYZ0000000000000000", "url": "https://cendolsatay.my/news/local/night-market-returns-to-jonker-walk" },
      "received_at": "2026-12-14T09:30:00+08:00",
      "updated_at": "2026-12-14T11:00:00+08:00"
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 1 }
}
```

### GET /submissions/{id or external_id}

One of your stories, by our `id` or your `external_id`.

```bash
curl -H "Authorization: Bearer $KEY" "$BASE/submissions/story-48213"
```

The answer is `{ "data": { ... } }` with the same fields as in the list.

## Sending Us Stories

You need the `news:write` scope.

### Fields

| Field | Required | Rules |
| --- | --- | --- |
| `external_id` | Yes | Your own id for the story. Up to 190 characters. |
| `title` | Yes | Up to 200 characters. |
| `body` | Yes | HTML or plain text, up to 200,000 characters. At least 20 words after cleaning. |
| `canonical_url` | Yes | The story on your own site. `http` or `https`, up to 500 characters. |
| `summary` | No | Up to 500 characters. If missing, we use the start of the body (280 characters). |
| `language` | No | `en`, `ms` or `zh`. Default `en`. |
| `category` | No | One of our category slugs. If missing or unknown, we use the default category we set for you. |
| `area` | No | One of our area slugs. Unknown slugs are ignored. |
| `tags` | No | Up to 10 tags, each up to 50 characters. |
| `author_name` | No | Up to 120 characters. Shown in the credit. |
| `published_at` | No | When you first published it. Our editors see it; our own publish time is set when we publish. |
| `image_url` | No | A picture for the story. `http` or `https`, up to 500 characters. |
| `image_alt` | No | Up to 200 characters. Default: the title. |
| `image_credit` | No | Up to 120 characters. Default: your credit name. |

### What Happens to Your Story

1. **It lands in our editors' review queue.** Nothing goes live until an editor checks the facts and publishes it.
2. **We credit you.** The story carries your name (and `author_name`, if given) as its source, with a link to your `canonical_url`.
3. **You can update it while it is in review.** Send the same `external_id` again and we replace the title, body, picture and the rest. `versions` counts how many versions we received.
4. **After we decide, updates are kept for reference only.** Once a story is published, archived or deleted, a new version does not change it. Contact us if a published story needs a correction.
5. **A bad update never loses a good version.** If a new version can't be used (for example it is too short), the earlier version stays with our editors. You get the reason in `error`, and `state` stays `in_review`.
6. **Sending exactly the same version again changes nothing.** The answer says so, and `versions` stays the same.

Your story's `state` is one of:

| State | Meaning |
| --- | --- |
| `in_review` | With our editors. |
| `published` | Live on our site. `article.url` links to it. |
| `rejected` | Our newsroom archived or deleted it before it went live. |
| `failed` | We could not use it. See `error`. |

Use the `submission.published` and `submission.rejected` webhooks to hear about decisions without polling.

### Pictures

We download the picture from `image_url` ourselves. It must:

- be on a public internet address (not a private network),
- answer with an image content type (`image/...`),
- be 8 MB or smaller,
- answer within 10 seconds, with at most 3 redirects.

If we can't fetch it, the story still goes through without a picture, and an editor can add one. We only download again when `image_url` changes.

### Body HTML

We turn your HTML into our own format. Only these survive:

- Paragraphs: `p`
- Headings: `h1` and `h2` become main headings; `h3` to `h6` become sub-headings
- Lists: `ul`, `ol` (with `start`), `li`
- `blockquote`, `hr`, `br`
- `strong` / `b`, `em` / `i`, `s` / `strike` / `del`
- Links: `a` with an `http` or `https` `href`

Wrappers such as `div`, `section`, `article`, `main`, `header`, `footer`, `aside` and `figure` are unwrapped. Other tags (like `span`) are removed but their text is kept.

These are dropped completely, with their content: `script`, `style`, `iframe`, `object`, `embed`, `noscript`, `template`, `svg`, `video`, `audio`, `form`, `button`, `input`, `select`, `textarea`, `img`, `picture` and `figcaption`. Pictures inside the body are not kept; use `image_url` for the cover.

Plain text works too. A blank line starts a new paragraph, and a single line break stays a line break.

The body must have **at least 20 words** after cleaning. For Chinese (`language: "zh"`) we count characters instead: at least 60, not counting spaces.

### Malay and Chinese Stories

Send `language: "ms"` or `"zh"`. We keep your text in that language and also show it to our editors in the English slot, so they can write or check the English version before publishing.

## Feeds

Instead of calling `POST /submissions`, you can give us a feed. We read it **every hour** and treat each item exactly like a story sent through the API: it lands in review, and the same item is updated while it is in review.

- Formats: **RSS 2.0**, **Atom** and **JSON Feed**.
- We read the newest **30 items** each time. The feed can be up to 5 MB.
- Your partner account needs the `news:write` scope. Our staff switch the feed on in Admin › Partners.
- Items that miss a required field (id, title, body or link) are skipped.
- Feed stories show `"via": "feed"` in `/submissions`.

How we map each format:

| Our field | RSS 2.0 | Atom | JSON Feed |
| --- | --- | --- | --- |
| `external_id` | `guid`, else `link` | `id`, else the link | `id`, else `url` |
| `title` | `title` | `title` | `title` |
| `summary` | `description` (tags removed) | `summary` (tags removed) | `summary` |
| `body` | `content:encoded`, else `description` | `content`, else `summary` | `content_html`, else `content_text` |
| `canonical_url` | `link` | `link` with `rel="alternate"` (or no `rel`) | `url`, else `external_url` |
| `author_name` | `dc:creator`, else `author` | `author/name` | `authors[0].name`, else `author.name` |
| `published_at` | `pubDate` | `published`, else `updated` | `date_published` |
| `image_url` | first `enclosure` with an `image/` type, else `media:content`, else `media:thumbnail` | not read | `image`, else `banner_image` |
| `tags` | not read | not read | `tags` (first 10) |
| `language` | channel `language` | feed `xml:lang` | item `language`, else feed `language` |

Language codes are matched on their first two letters (`ms-MY` becomes `ms`). Anything other than `en`, `ms` or `zh` means English. Summaries are cut to 480 characters. Category and area are not read from feeds; we use your default category.

## Webhooks

We can call a URL on your server when something changes. Tell us the URL and the events you want; our staff add it in Admin › Partners. The URL must use `https://` and be on the public internet. We give you a **signing secret** (`whsec_...`) once. We can make a new one at any time; the old one then stops working.

### Events

| Event | Scope needed | When |
| --- | --- | --- |
| `news.published` | `news:read` | One of our stories goes live (scheduled stories within a minute of their time). |
| `news.updated` | `news:read` | A live story's title, summary, body, truth label, category, area, breaking flag or correction changes. |
| `news.removed` | `news:read` | A story we announced is no longer live. |
| `alert.published` | `alerts:read` | An alert is published. |
| `alert.updated` | `alerts:read` | An alert's public title, summary, place, severity, location or type changes. |
| `alert.resolved` | `alerts:read` | An alert is resolved. |
| `alert.removed` | `alerts:read` | An alert we announced is no longer public. |
| `submission.published` | `news:write` | Your story was published. Only you get this. |
| `submission.rejected` | `news:write` | Your story was archived or deleted before it went live. Only you get this. |

Stories that came from partners never go out as `news.*` events.

### Payload

Every call is a `POST` with a JSON body:

```json
{
  "id": "01JF41CDXYZ0123456789ABCDE",
  "event": "news.published",
  "created_at": "2026-12-14T09:00:05+08:00",
  "data": { "article": { "id": "01JF3Z8Q4X7K2M9N5P6R8S0T1V", "slug": "jonker-walk-night-market-returns", "title": "...", "url": "..." } }
}
```

What is in `data`:

| Event | `data` |
| --- | --- |
| `news.published`, `news.updated` | `{ "article": <same shape as a story in GET /news> }` |
| `news.removed` | `{ "article": { "id", "slug", "removed_at" } }` |
| `alert.published`, `alert.updated`, `alert.resolved` | `{ "alert": <same shape as an alert in GET /alerts> }` |
| `alert.removed` | `{ "alert": { "ref", "removed_at" } }` |
| `submission.published`, `submission.rejected` | `{ "submission": <same shape as GET /submissions/{id}> }` |
| `ping` | `{ "message": "Test from Cendol Satay" }` |

Webhook payloads use English. Fetch the item with `?lang=` if you need another language.

### Headers

| Header | Value |
| --- | --- |
| `X-CendolSatay-Event` | The event name, e.g. `news.published`. |
| `X-CendolSatay-Delivery` | The delivery id (same as `id` in the body). Retries keep the same id. |
| `X-CendolSatay-Timestamp` | Unix time in seconds of this attempt. |
| `X-CendolSatay-Signature` | `sha256=<hex>` |
| `User-Agent` | `CendolSatay-Webhooks/1.0` |

### Checking the Signature

The signature is the HMAC-SHA256 of `"{timestamp}.{raw body}"`, keyed with your signing secret, as lowercase hex.

Always:

- use the **raw body** exactly as received (don't parse and re-encode the JSON first),
- reject calls whose timestamp is more than **5 minutes** from your clock,
- compare signatures in **constant time**,
- ignore a `X-CendolSatay-Delivery` id you have already handled.

**PHP**

```php
<?php
$secret    = getenv('CENDOLSATAY_WEBHOOK_SECRET'); // whsec_...
$body      = file_get_contents('php://input');
$timestamp = $_SERVER['HTTP_X_CENDOLSATAY_TIMESTAMP'] ?? '';
$signature = $_SERVER['HTTP_X_CENDOLSATAY_SIGNATURE'] ?? '';

if (! ctype_digit($timestamp) || abs(time() - (int) $timestamp) > 300) {
    http_response_code(400);
    exit('Old or missing timestamp');
}

$expected = 'sha256=' . hash_hmac('sha256', $timestamp . '.' . $body, $secret);
if (! hash_equals($expected, $signature)) {
    http_response_code(401);
    exit('Bad signature');
}

$event = json_decode($body, true);
// Quickly store or queue $event, then answer 2xx.
http_response_code(204);
```

**Node.js (Express)**

```js
const crypto = require('crypto');
const express = require('express');

const app = express();
const secret = process.env.CENDOLSATAY_WEBHOOK_SECRET; // whsec_...

app.post('/webhooks/cendolsatay', express.raw({ type: 'application/json' }), (req, res) => {
  const timestamp = req.get('X-CendolSatay-Timestamp') || '';
  const signature = req.get('X-CendolSatay-Signature') || '';

  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
    return res.status(400).send('Old or missing timestamp');
  }

  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(timestamp + '.' + req.body.toString('utf8'))
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).send('Bad signature');
  }

  const event = JSON.parse(req.body.toString('utf8'));
  // Quickly store or queue the event, then answer 2xx.
  res.sendStatus(204);
});
```

### Answering and Retries

- Answer with any **2xx** status within **10 seconds**. Do slow work later, in your own queue.
- We don't follow redirects. Give us the final URL.
- If you don't answer 2xx in time, we try again after about **1 minute, 5 minutes, 15 minutes, 30 minutes, 1 hour and 4 hours** (7 tries over about 6 hours). Then we give up on that delivery.
- Each retry has a new timestamp and signature, but the same delivery id and body.
- After **20 deliveries in a row** fail (all retries used up), we **switch the webhook off**. Any successful delivery resets the count. Contact us to switch it back on.
- Deliveries can arrive out of order. Use `updated_at` in the data, or fetch the item, to know what is newest.

### Test Event

Our staff can send a `ping` event from Admin › Partners to check your endpoint. It is signed like any other event, sent once and never retried. Your endpoint should answer 2xx to it, whatever events you chose.

## Content Rules

- **Credit us.** When you show our news, alerts or places, credit "Cendol Satay" and link to the item's `url`. Every story also has `"credit": "Cendol Satay"` to remind you.
- **Partner stories stay put.** Stories that came to us from partners are never shared onward through this API or its webhooks.
- **Alerts protect reporters.** Alerts never include who reported them. Please don't try to work it out, and keep photos as we publish them (faces and number plates blurred).
- **Respect removals.** When we remove a story or alert (`news.removed`, `alert.removed`, or a `404`), remove your copy too.
- **Label promotions.** Show items with `is_promotion: true` as promotional.

## Changelog

### 1.0.0 (2026-12-14)

- First release: news, categories, areas, alerts, places, story submissions, feeds and webhooks.
