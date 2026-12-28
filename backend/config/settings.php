<?php

/*
| Every setting the admin can change, with its default value, validation rule and
| whether the public site may read it. Values live in the `settings` table; anything
| not saved yet falls back to the default here. Secrets (API keys, passwords) do not
| belong here; keep them in .env.
*/

return [
    'general' => [
        'site_name' => ['default' => 'Cendol Satay', 'rules' => 'required|string|max:80', 'public' => true],
        'tagline' => ['default' => 'Melaka news & places', 'rules' => 'nullable|string|max:120', 'public' => true],
        'default_locale' => ['default' => 'en', 'rules' => 'required|in:en,ms,zh', 'public' => true],
        // English is the source language and is always on
        'enabled_locales' => ['default' => ['en', 'ms', 'zh'], 'rules' => 'required|array|contains:en', 'each' => 'in:en,ms,zh', 'public' => true],
        'timezone' => ['default' => 'Asia/Kuala_Lumpur', 'rules' => 'required|timezone', 'public' => true],
        'contact_email' => ['default' => null, 'rules' => 'nullable|email', 'public' => true],
        'contact_phone' => ['default' => null, 'rules' => 'nullable|string|max:20', 'public' => true],
        'social_links' => ['default' => ['facebook' => null, 'instagram' => null, 'tiktok' => null, 'x' => null], 'rules' => 'nullable|array', 'public' => true],
        'seo_title' => ['default' => 'Cendol Satay · Melaka news & places', 'rules' => 'nullable|string|max:70', 'public' => true],
        'seo_description' => ['default' => null, 'rules' => 'nullable|string|max:160', 'public' => true],
        'maintenance_mode' => ['default' => false, 'rules' => 'boolean', 'public' => true],
        // the running marquee under the header; off hides it everywhere without touching the lines
        'marquee_enabled' => ['default' => true, 'rules' => 'boolean', 'public' => true],
        'maintenance_message' => ['default' => 'We are making some improvements. Please check back soon.', 'rules' => 'nullable|string|max:200', 'public' => true],
    ],
    'security' => [
        'require_two_factor_roles' => ['default' => ['super-admin', 'admin', 'finance', 'editor', 'journalist', 'verifier', 'moderator'], 'rules' => 'array', 'public' => false],
        'password_min_length' => ['default' => 10, 'rules' => 'required|integer|min:8|max:64', 'public' => true],
        'max_login_attempts' => ['default' => 5, 'rules' => 'required|integer|min:3|max:20', 'public' => false],
        'lockout_minutes' => ['default' => 15, 'rules' => 'required|integer|min:1|max:1440', 'public' => false],
        'token_lifetime_hours' => ['default' => 12, 'rules' => 'required|integer|min:1|max:720', 'public' => false],
        'remember_days' => ['default' => 30, 'rules' => 'required|integer|min:1|max:90', 'public' => false],
        'otp_channels' => ['default' => ['email'], 'rules' => 'required|array|min:1', 'public' => true],
        'admin_ip_allowlist' => ['default' => [], 'rules' => 'array', 'public' => false],
    ],
    // Printed on every invoice, receipt, credit note and report.
    'company' => [
        'business_name' => ['default' => 'Cendol Satay', 'rules' => 'required|string|max:190', 'public' => true],
        'registration_no' => ['default' => null, 'rules' => 'nullable|string|max:60', 'public' => true],
        'tax_id' => ['default' => null, 'rules' => 'nullable|string|max:40', 'public' => false],
        'sst_no' => ['default' => null, 'rules' => 'nullable|string|max:40', 'public' => false],
        'address' => ['default' => 'Melaka, Malaysia', 'rules' => 'nullable|string|max:500', 'public' => true],
        'email' => ['default' => null, 'rules' => 'nullable|email|max:190', 'public' => false],
        'phone' => ['default' => null, 'rules' => 'nullable|string|max:30', 'public' => false],
        'website' => ['default' => null, 'rules' => 'nullable|string|max:190', 'public' => false],
        'bank_name' => ['default' => null, 'rules' => 'nullable|string|max:120', 'public' => false],
        'bank_account_name' => ['default' => null, 'rules' => 'nullable|string|max:190', 'public' => false],
        'bank_account_no' => ['default' => null, 'rules' => 'nullable|string|max:40', 'public' => false],
    ],
    'billing' => [
        'invoice_prefix' => ['default' => 'CS-INV', 'rules' => 'required|string|max:12|regex:/^[A-Z0-9-]+$/', 'public' => false],
        'receipt_prefix' => ['default' => 'CS-RCP', 'rules' => 'required|string|max:12|regex:/^[A-Z0-9-]+$/', 'public' => false],
        'refund_prefix' => ['default' => 'CS-RFD', 'rules' => 'required|string|max:12|regex:/^[A-Z0-9-]+$/', 'public' => false],
        'credit_note_prefix' => ['default' => 'CS-CN', 'rules' => 'required|string|max:12|regex:/^[A-Z0-9-]+$/', 'public' => false],
        'expense_prefix' => ['default' => 'CS-EXP', 'rules' => 'required|string|max:12|regex:/^[A-Z0-9-]+$/', 'public' => false],
        'payment_terms_days' => ['default' => 14, 'rules' => 'required|integer|min:0|max:120', 'public' => false],
        'tax_enabled' => ['default' => false, 'rules' => 'boolean', 'public' => false],
        'tax_label' => ['default' => 'SST', 'rules' => 'required|string|max:20', 'public' => false],
        'default_tax_rate' => ['default' => 8, 'rules' => 'required|numeric|min:0|max:100', 'public' => false],
        'invoice_notes' => ['default' => 'Thank you for supporting Cendol Satay.', 'rules' => 'nullable|string|max:1000', 'public' => false],
        'invoice_terms' => ['default' => "Please quote the invoice number as your payment reference.\nThis is a computer-generated document; no signature is required.", 'rules' => 'nullable|string|max:2000', 'public' => false],
        'email_invoices' => ['default' => true, 'rules' => 'boolean', 'public' => false],
        'send_reminders' => ['default' => true, 'rules' => 'boolean', 'public' => false],
        'reminder_days' => ['default' => 3, 'rules' => 'required|integer|min:1|max:60', 'public' => false],
        'renewal_notice_days' => ['default' => 7, 'rules' => 'required|integer|min:1|max:30', 'public' => false],
        'grace_days' => ['default' => 7, 'rules' => 'required|integer|min:0|max:30', 'public' => false],
        // business websites: the starting price shown for a custom layout (quoted and invoiced separately)
        'site_custom_layout_price' => ['default' => 300, 'rules' => 'required|numeric|min:0|max:100000', 'public' => true],
        'expense_categories' => [
            'default' => ['Hosting & software', 'Marketing', 'Printing & stationery', 'Transport', 'Equipment', 'Bank charges', 'Professional fees', 'Other'],
            'rules' => 'required|array|min:1',
            'public' => false,
        ],
    ],
    // Places directory and reviews.
    'directory' => [
        'checkin_radius_m' => ['default' => 150, 'rules' => 'required|integer|min:50|max:1000', 'public' => true],
        'reviews_per_day' => ['default' => 5, 'rules' => 'required|integer|min:1|max:50', 'public' => false],
        'blocked_words' => ['default' => [], 'rules' => 'array', 'public' => false],
        'map_center' => ['default' => ['lat' => 2.1960, 'lng' => 102.2480, 'zoom' => 13], 'rules' => 'required|array', 'public' => true],
        // the category buttons under the search box on the Places page, in order (up to 10)
        'quick_picks' => ['default' => ['restaurant', 'cafe', 'bakery', 'buffet-catering', 'plumber', 'electrician', 'aircon-service', 'car-workshop', 'bookstore', 'clinic'], 'rules' => 'array|max:10', 'each' => 'string|exists:sectors,slug', 'public' => false],
    ],
    // Civic reports and public alerts.
    'reports' => [
        'reports_per_day' => ['default' => 5, 'rules' => 'required|integer|min:1|max:50', 'public' => false],
        'max_files' => ['default' => 6, 'rules' => 'required|integer|min:1|max:20', 'public' => true],
        'max_file_mb' => ['default' => 25, 'rules' => 'required|integer|min:1|max:200', 'public' => true],
        'nearby_radius_m' => ['default' => 500, 'rules' => 'required|integer|min:50|max:5000', 'public' => false],
        'purge_rejected_days' => ['default' => 180, 'rules' => 'required|integer|min:30|max:3650', 'public' => true],
        'reference_prefix' => ['default' => 'MLK', 'rules' => 'required|string|max:8|regex:/^[A-Z0-9]+$/', 'public' => false],
        'default_agency' => ['default' => 'PDRM IPD Melaka Tengah', 'rules' => 'nullable|string|max:150', 'public' => false],
        // readers this close to an active alert are asked if it's still happening; their "still there" keeps it up longer
        'checkin_radius_km' => ['default' => 3, 'rules' => 'required|numeric|min:0.2|max:30', 'public' => false],
        // signed-in readers can say what they see at an alert (Still There, Getting Worse, No Longer There) and agree with it
        'reactions_enabled' => ['default' => true, 'rules' => 'boolean', 'public' => true],
    ],
    // Paying invoices online. Gateway keys are kept encrypted in payment_credentials (Settings › Payments) or .env, never here.
    /*
    | Deploy & monitoring: read by scripts/server/deploy.sh and watchdog.sh (to be added).
    | Bot tokens and API keys stay in .env (DEPLOY_* / TELEGRAM_* / WHATSAPP_*), never here.
    */
    'deploy' => [
        'auto_deploy' => ['default' => false, 'rules' => 'boolean', 'public' => false],
        'branch' => ['default' => 'main', 'rules' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9._\/-]+$/'], 'public' => false],
        'check_minutes' => ['default' => 5, 'rules' => 'required|integer|min:1|max:1440', 'public' => false],
        'run_migrations' => ['default' => true, 'rules' => 'boolean', 'public' => false],
        'rebuild_sites' => ['default' => true, 'rules' => 'boolean', 'public' => false],
        'notify_channels' => ['default' => [], 'rules' => 'array', 'each' => 'in:telegram,whatsapp', 'public' => false],
        'telegram_chat_ids' => ['default' => [], 'rules' => 'array|max:10', 'each' => ['string', 'regex:/^-?[0-9]{3,20}$|^@[A-Za-z0-9_]{5,32}$/'], 'public' => false],
        'whatsapp_numbers' => ['default' => [], 'rules' => 'array|max:10', 'each' => ['string', 'regex:/^\+?[0-9]{8,15}$/'], 'public' => false],
        'notify_events' => [
            'default' => ['deploy_done', 'deploy_failed', 'site_down', 'site_up', 'server_warning', 'ssl_expiry', 'domain_expiry'],
            'rules' => 'array',
            'each' => 'in:deploy_done,deploy_failed,deploy_waiting,site_down,site_up,server_warning,ssl_expiry,domain_expiry,daily_summary',
            'public' => false,
        ],
        'watch_minutes' => ['default' => 5, 'rules' => 'required|integer|min:1|max:60', 'public' => false],
        'watch_urls' => ['default' => [], 'rules' => 'array|max:20', 'each' => 'url:http,https', 'public' => false],
        'disk_warn_percent' => ['default' => 85, 'rules' => 'required|integer|min:50|max:99', 'public' => false],
        'memory_warn_percent' => ['default' => 90, 'rules' => 'required|integer|min:50|max:99', 'public' => false],
        'daily_summary_time' => ['default' => null, 'rules' => ['nullable', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'], 'public' => false],
        'expiry_reminder_days' => ['default' => [30, 7, 1], 'rules' => 'array|max:6', 'each' => 'integer|min:1|max:365', 'public' => false],
    ],
    'payments' => [
        'online_enabled' => ['default' => false, 'rules' => 'boolean', 'public' => false],
        'methods' => [
            'default' => ['fpx', 'card', 'duitnow_qr', 'ewallet', 'paypal'],
            'rules' => 'array',
            'public' => false,
        ],
    ],
    'extra' => [
        // Search engine ownership checks: only the code from the meta tag's content="…" part.
        'google_site_verification' => ['default' => null, 'rules' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9_-]+$/'], 'public' => true],
        'bing_site_verification' => ['default' => null, 'rules' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9_-]+$/'], 'public' => true],
        // Visitor counting and ad pixels. The public site only loads them on the live site (NEXT_PUBLIC_ALLOW_INDEXING=true).
        'google_analytics_id' => ['default' => null, 'rules' => ['nullable', 'string', 'max:30', 'regex:/^G-[A-Z0-9]{4,20}$/'], 'public' => true],
        'google_tag_manager_id' => ['default' => null, 'rules' => ['nullable', 'string', 'max:30', 'regex:/^GTM-[A-Z0-9]{4,20}$/'], 'public' => true],
        'meta_pixel_id' => ['default' => null, 'rules' => ['nullable', 'string', 'regex:/^[0-9]{6,20}$/'], 'public' => true],
        'tiktok_pixel_id' => ['default' => null, 'rules' => ['nullable', 'string', 'regex:/^[A-Z0-9]{8,30}$/'], 'public' => true],
        'clarity_project_id' => ['default' => null, 'rules' => ['nullable', 'string', 'regex:/^[a-z0-9]{6,20}$/'], 'public' => true],
        'items_per_page_default' => ['default' => 25, 'rules' => 'required|in:10,25,50,100', 'public' => false],
    ],
];
