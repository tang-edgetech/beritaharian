<?php

/*
| The partner API (docs/api/partner-api.md).
*/
return [
    // Feeds, pictures and webhooks may only reach public internet addresses, so nobody can point us at our own
    // network. Turn this on for local testing only.
    'allow_private_urls' => (bool) env('PARTNER_ALLOW_PRIVATE_URLS', false),

    // seconds we wait for a partner's feed, picture or webhook
    'http_timeout' => (int) env('PARTNER_HTTP_TIMEOUT', 10),

    // largest feed and picture we download (bytes)
    'max_feed_bytes' => 5 * 1024 * 1024,
    'max_image_bytes' => 8 * 1024 * 1024,

    // newest items read from a feed on each hourly check
    'feed_items' => 30,

    // how long the call log is kept (days)
    'log_days' => 60,
];
