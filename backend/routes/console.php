<?php

use App\Models\News\Article;
use App\Models\OtpCode;
use App\Models\User;
use App\Services\Billing\InvoiceReminders;
use App\Services\Billing\SubscriptionService;
use App\Services\Civic\IncidentService;
use App\Services\Directory\ReviewService;
use App\Services\HealthCheck;
use App\Services\Partners\FeedReader;
use App\Services\Partners\Webhooks;
use App\Services\Payments\OnlinePayments;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

// cPanel cron, every minute:  php /home/USER/backend/artisan schedule:run >> /dev/null 2>&1
Schedule::command('sanctum:prune-expired --hours=24')->daily();
Schedule::call(fn () => OtpCode::where('created_at', '<', now()->subDays(2))->delete())->daily()->name('prune-otp-codes');
Schedule::command('queue:work --stop-when-empty --max-time=55')->everyMinute()->withoutOverlapping();

// Scheduled stories already show on the site once their time comes; this only tidies their status for the admin lists.
Schedule::call(fn () => Article::where('status', Article::SCHEDULED)->where('published_at', '<=', now())->update(['status' => Article::PUBLISHED]))
    ->everyMinute()->name('publish-scheduled-articles');

// Receipt photos from reviews are deleted 90 days after a moderator checked them.
Schedule::call(fn () => app(ReviewService::class)->purgeReceipts())->dailyAt('03:30')->name('purge-review-receipts');

// Files from rejected and withdrawn civic reports are deleted after the retention period in Settings › Reports.
Schedule::call(fn () => app(IncidentService::class)->purgeExpiredEvidence())->dailyAt('03:45')->name('purge-incident-evidence');

// Alerts about things that pass (floods, crashes) end by themselves unless someone nearby confirmed them.
Schedule::call(fn () => app(IncidentService::class)->endExpiredAlerts())->everyFiveMinutes()->name('end-expired-alerts')->withoutOverlapping();

// Plans: renewal invoices, ended periods and stale orders; then reminders for overdue invoices.
Schedule::call(fn () => app(SubscriptionService::class)->daily(User::role('super-admin')->orderBy('id')->first()))->dailyAt('06:00')->name('subscriptions-daily');
Schedule::call(fn () => app(InvoiceReminders::class)->send())->dailyAt('09:00')->name('invoice-reminders');

// Heartbeat for /api/v1/health, so the uptime monitor notices when the cron job stops.
Schedule::call(fn () => Cache::forever(HealthCheck::HEARTBEAT, now()->timestamp))->everyMinute()->name('health-heartbeat');

// Nightly backup of the database and uploaded files (config/backup.php), old ones tidied, and a daily check that it worked.
Schedule::command('backup:clean')->dailyAt('01:30')->withoutOverlapping();
Schedule::command('backup:run')->dailyAt('02:00')->withoutOverlapping();
Schedule::command('backup:monitor')->dailyAt('07:00');

// Online payments: ask Billplz and PayPal about checkouts that never came back (a missed callback, a closed window), and expire old ones.
Schedule::call(fn () => app(OnlinePayments::class)->reconcile())->hourlyAt(20)->name('online-payments-reconcile')->withoutOverlapping();

// Partner API: tell partners about stories that went live on schedule; read partners' feeds; trim the call log.
Schedule::call(fn () => app(Webhooks::class)->announceDue())->everyMinute()->name('partner-announce-due')->withoutOverlapping();
Schedule::call(fn () => app(FeedReader::class)->fetchAll())->hourlyAt(35)->name('partner-feeds')->withoutOverlapping();
Schedule::call(fn () => DB::table('api_request_logs')->where('created_at', '<', now()->subDays((int) config('partners.log_days')))->delete())->dailyAt('03:50')->name('prune-partner-logs');
