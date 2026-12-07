<?php

namespace App\Services;

use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\News\Article;
use App\Models\User;
use App\Services\Payments\OnlinePayments;
use App\Services\Security\Captcha;
use App\Services\Security\UploadScanner;
use Database\Seeders\PrimaryAdminSeeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification;
use Throwable;

/**
 * Everything worth checking before (and after) going live, in plain words.
 * Run with `php artisan app:launch-check` on the live server.
 *
 * "fail" must be fixed before launch; "warn" is recommended or depends on the hosting.
 */
class LaunchCheck
{
    public const PASS = 'pass';

    public const WARN = 'warn';

    public const FAIL = 'fail';

    public function __construct(private SettingService $settings, private HealthCheck $health) {}

    /** @return list<array{group: string, item: string, status: string, advice: string}> */
    public function run(): array
    {
        $rows = [];
        $add = function (string $group, string $item, bool $ok, string $advice, string $level = self::FAIL) use (&$rows): void {
            $rows[] = ['group' => $group, 'item' => $item, 'status' => $ok ? self::PASS : $level, 'advice' => $ok ? '' : $advice];
        };

        // The server
        $add('Server', 'Production mode', app()->environment('production'), 'Set APP_ENV=production.');
        $add('Server', 'Error details hidden', ! config('app.debug'), 'Set APP_DEBUG=false so visitors never see code or settings.');
        $add('Server', 'App key set', filled(config('app.key')), 'Run php artisan key:generate once.');
        $add('Server', 'API on HTTPS', str_starts_with((string) config('app.url'), 'https://'), 'Set APP_URL to the https:// address of the API.');
        $add('Server', 'Site address on HTTPS', str_starts_with((string) config('services.web.url'), 'https://'), 'Set WEB_URL to the https:// address of the public site (used in emails).');
        $origins = (array) config('cors.allowed_origins');
        $add('Server', 'Only live sites may call the API', $origins !== [] && collect($origins)->every(fn ($o) => str_starts_with($o, 'https://') && ! str_contains($o, 'localhost')),
            'Set CORS_ALLOWED_ORIGINS to the https:// addresses of the site and admin only.');
        $add('Server', 'Logs not too chatty', config('logging.channels.single.level') !== 'debug', 'Set LOG_LEVEL=warning (debug logs can hold personal details).', self::WARN);
        $add('Server', 'Real visitor addresses', filled(config('app.trusted_proxies')),
            'If the API sits behind Cloudflare, a load balancer or a CDN, set TRUSTED_PROXIES. Ignore this on a plain cPanel host.', self::WARN);

        // Email and background jobs
        $add('Email', 'Emails are really sent', ! in_array(config('mail.default'), ['log', 'array'], true), 'Set MAIL_MAILER (e.g. smtp) and the MAIL_* details, or sign-up codes never arrive.');
        $add('Email', 'A real sender address', ! str_contains((string) config('mail.from.address'), 'example.com'), 'Set MAIL_FROM_ADDRESS to an address on your domain (with SPF, DKIM and DMARC records).');
        $add('Email', 'Jobs run in the background', config('queue.default') !== 'sync', 'Set QUEUE_CONNECTION=database so pages do not wait for emails.', self::WARN);
        $add('Public site', 'Pages refresh after publishing', filled(config('services.web.revalidate_url')) && filled(config('services.web.revalidate_secret')),
            'Set WEB_REVALIDATE_URL and WEB_REVALIDATE_SECRET (same secret as the site\'s REVALIDATE_SECRET).', self::WARN);

        // Protection
        $add('Protection', '"I am human" check on', app(Captcha::class)->enabled(), 'Set TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY from Cloudflare (free).', self::WARN);
        $add('Protection', 'Uploads are virus-scanned', app(UploadScanner::class)->enabled(), 'Set CLAMAV_SOCKET (ask the host for ClamAV, or run it on a small VPS).', self::WARN);
        try {
            $noTwoFactor = User::role('super-admin')->whereNull('two_factor_confirmed_at')->count();
        } catch (Throwable) {
            $noTwoFactor = 0;
        }
        $add('Protection', 'Super admins use two-step sign-in', $noTwoFactor === 0, "{$noTwoFactor} super admin(s) haven't turned on two-step sign-in yet.");
        try {
            $defaultPassword = User::role('super-admin')->get(['id', 'password', 'password_change_required'])
                ->filter(fn (User $u) => $u->password_change_required || Hash::check(PrimaryAdminSeeder::DEFAULT_PASSWORD, $u->password))->count();
        } catch (Throwable) {
            $defaultPassword = 0;
        }
        $add('Protection', 'Default admin password changed', $defaultPassword === 0, "{$defaultPassword} super admin(s) still use the default password. Sign in and choose a new one.");

        // Backups and monitoring
        $disks = (array) config('backup.backup.destination.disks');
        $add('Backups', 'Backups are encrypted', filled(config('backup.backup.password')), 'Set BACKUP_ARCHIVE_PASSWORD and keep it somewhere safe outside the server.');
        $add('Backups', 'A copy leaves the server', in_array('offsite', $disks, true) && filled(config('filesystems.disks.offsite.bucket')),
            'Set the BACKUP_S3_* values and BACKUP_DISKS=backups,offsite.');
        $add('Backups', 'Someone hears when a backup fails', (array) config('backup.notifications.notifications.'.BackupHasFailedNotification::class) !== [], 'Set BACKUP_NOTIFY_EMAIL.', self::WARN);
        $add('Monitoring', 'Errors are reported', filled(config('sentry.dsn')), 'Create a free Sentry project and set SENTRY_LARAVEL_DSN.', self::WARN);
        $add('Monitoring', 'Health details are private', filled(config('app.health_token')), 'Set HEALTH_TOKEN, and give it to the uptime monitor as the X-Health-Token header.', self::WARN);

        // Content and company details
        $add('Company', 'SSM number filled in', filled($this->settings->get('company', 'registration_no')), 'Fill in Settings › Company (it shows on invoices and the About page).', self::WARN);
        $add('Company', 'Bank account filled in', filled($this->settings->get('company', 'bank_account_no')), 'Fill in Settings › Company › bank account before taking orders.', self::WARN);
        // Online payments: only checked once they are switched on in Settings › Payments
        if ($this->settings->get('payments', 'online_enabled')) {
            $online = app(OnlinePayments::class);
            $add('Payments', 'Online payment keys set', $online->gatewayReady('billplz') || $online->gatewayReady('paypal'),
                'Set the Billplz and/or PayPal keys in .env, or turn off online payments in Settings › Payments.');
            $add('Payments', 'Billplz takes real money', ! $online->gatewayReady('billplz') || ! app(Payments\GatewayKeys::class)->sandbox('billplz'),
                'Billplz is still in sandbox mode: set BILLPLZ_SANDBOX=false with the live account keys.');
            $add('Payments', 'PayPal takes real money', ! $online->gatewayReady('paypal') || ! app(Payments\GatewayKeys::class)->sandbox('paypal'),
                'PayPal is still in sandbox mode: set PAYPAL_SANDBOX=false with the live app keys.');
        }
        $add('Company', 'Contact email filled in', filled($this->settings->get('general', 'contact_email')), 'Fill in Settings › General › contact email (shown on the About and Privacy pages).', self::WARN);
        try {
            $samples = Article::withTrashed()->whereHas('tags', fn ($q) => $q->where('slug', 'sample'))->count()
                + Business::withTrashed()->where('name', 'like', '%(sample)')->count()
                + Incident::withTrashed()->where('title', 'like', '%(sample)')->count();
        } catch (Throwable) {
            $samples = 0;
        }
        $add('Content', 'No sample stories, places or reports', $samples === 0, "{$samples} sample item(s) are still in the database. Remove them with the commands at the top of database/seeders/Demo*Seeder.php.");

        // Live checks
        $health = $this->health->run();
        foreach (['database', 'storage', 'scheduler', 'backups'] as $name) {
            $check = $health[$name];
            $rows[] = [
                'group' => 'Running now',
                'item' => ucfirst(str_replace('_', ' ', $name)),
                'status' => match ($check['status']) {
                    HealthCheck::OK => self::PASS, HealthCheck::WARN => self::WARN, default => self::FAIL
                },
                'advice' => $check['status'] === HealthCheck::OK ? '' : $check['message'],
            ];
        }

        return $rows;
    }
}
