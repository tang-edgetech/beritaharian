<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // "I am human" check (Cloudflare Turnstile) on sign-up, forgotten password, reports and new places. Empty keys = off.
    'turnstile' => [
        'site_key' => env('TURNSTILE_SITE_KEY'),
        'secret_key' => env('TURNSTILE_SECRET_KEY'),
        'fail_open' => (bool) env('TURNSTILE_FAIL_OPEN', false),
    ],

    // Virus scan of files the public uploads, through a ClamAV daemon. Empty socket = off.
    'clamav' => [
        'socket' => env('CLAMAV_SOCKET'),
        'fail_open' => (bool) env('CLAMAV_FAIL_OPEN', false),
    ],

    // Push notifications to the mobile app through Expo. The access token is optional (Expo > Access tokens, "enhanced push security").
    'expo' => [
        'push_enabled' => (bool) env('EXPO_PUSH_ENABLED', true),
        'access_token' => env('EXPO_ACCESS_TOKEN'),
    ],

    // The public Next.js site, told to refresh its cached pages after news changes.
    'web' => [
        'url' => env('WEB_URL', 'http://localhost:3000'),
        'revalidate_url' => env('WEB_REVALIDATE_URL'),
        'revalidate_secret' => env('WEB_REVALIDATE_SECRET'),
    ],

    // Server alerts (Settings › Deploy). Telegram: a bot from @BotFather. WhatsApp: the Meta WhatsApp Cloud API.
    'telegram' => [
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
    ],
    'whatsapp' => [
        'token' => env('WHATSAPP_TOKEN'),
        'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
    ],

    // Google Places API (New): a place's Google rating and a few photos. Off until a key is set.
    'google_places' => [
        'key' => env('GOOGLE_PLACES_KEY'),
        // minutes the rating and photo links are reused before asking Google again
        'cache_minutes' => (int) env('GOOGLE_PLACES_CACHE_MINUTES', 60),
    ],

];
