<?php

use Spatie\Backup\Notifications\Notifiable;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\BackupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\CleanupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\CleanupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\HealthyBackupWasFoundNotification;
use Spatie\Backup\Notifications\Notifications\UnhealthyBackupWasFoundNotification;
use Spatie\Backup\Tasks\Cleanup\Strategies\DefaultStrategy;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumAgeInDays;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumStorageInMegabytes;
use Spatie\DbDumper\Compressors\GzipCompressor;

/*
| Nightly backups (spatie/laravel-backup), run by the scheduler in routes/console.php.
|
| Each backup is one zip with the database dump and the files that can't be rebuilt:
| private uploads (report evidence, receipts, claim documents, bills) and public media.
| Set BACKUP_ARCHIVE_PASSWORD so the zip is encrypted (AES-256), and add "offsite" to
| BACKUP_DISKS with the BACKUP_S3_* values so a copy leaves the server.
|
| Restore: unzip with the password, import db-dumps/mysql-*.sql.gz into MySQL, and put
| the storage/app/private and public/media folders back.
*/

$disks = array_values(array_filter(array_map('trim', explode(',', (string) env('BACKUP_DISKS', 'backups')))));
$notify = env('BACKUP_NOTIFY_EMAIL') ? ['mail'] : [];
$name = env('BACKUP_NAME', 'cendol-satay');

return [

    'backup' => [
        'name' => $name,

        'source' => [
            'files' => [
                'include' => [
                    storage_path('app/private'),
                    public_path('media'),
                ],
                'exclude' => [
                    storage_path('app/backup-temp'),
                    storage_path('app/private/livewire-tmp'),
                ],
                'follow_links' => false,
                'ignore_unreadable_directories' => true,
                'relative_path' => base_path(),
            ],

            'databases' => [
                env('DB_CONNECTION', 'mysql'),
            ],
        ],

        'database_dump_compressor' => GzipCompressor::class,
        'database_dump_file_timestamp_format' => null,
        'database_dump_filename_base' => 'database',
        'database_dump_file_extension' => '',

        'destination' => [
            'compression_method' => ZipArchive::CM_DEFAULT,
            'compression_level' => 6,
            'filename_prefix' => '',
            'disks' => $disks,
            // Keep the local copy even when the off-site upload fails, and report the failure.
            'continue_on_failure' => true,
        ],

        'temporary_directory' => storage_path('app/backup-temp'),

        'password' => env('BACKUP_ARCHIVE_PASSWORD'),
        'encryption' => 'default',

        'verify_backup' => true,
        'tries' => 2,
        'retry_delay' => 60,
    ],

    // Emails only when something is wrong; set BACKUP_NOTIFY_EMAIL to receive them.
    'notifications' => [
        'notifications' => [
            BackupHasFailedNotification::class => $notify,
            UnhealthyBackupWasFoundNotification::class => $notify,
            CleanupHasFailedNotification::class => $notify,
            BackupWasSuccessfulNotification::class => [],
            HealthyBackupWasFoundNotification::class => [],
            CleanupWasSuccessfulNotification::class => [],
        ],

        'notifiable' => Notifiable::class,

        'mail' => [
            // The package needs a valid address even when emails are off; nothing is sent unless BACKUP_NOTIFY_EMAIL is set.
            'to' => env('BACKUP_NOTIFY_EMAIL') ?: 'nobody@example.com',
            'from' => [
                'address' => env('MAIL_FROM_ADDRESS', 'hello@example.com'),
                'name' => env('MAIL_FROM_NAME', 'Cendol Satay'),
            ],
        ],

        'slack' => ['webhook_url' => '', 'channel' => null, 'username' => null, 'icon' => null],
        'discord' => ['webhook_url' => '', 'username' => '', 'avatar_url' => ''],
        'webhook' => ['url' => ''],
    ],

    'log_channel' => null,

    // `php artisan backup:monitor` (daily) emails when the newest backup is over a day old or they grow too big.
    'monitor_backups' => [
        [
            'name' => $name,
            'disks' => $disks,
            'health_checks' => [
                MaximumAgeInDays::class => 1,
                MaximumStorageInMegabytes::class => (int) env('BACKUP_MAX_MB', 20000),
            ],
        ],
    ],

    'cleanup' => [
        'strategy' => DefaultStrategy::class,

        'default_strategy' => [
            'keep_all_backups_for_days' => 7,
            'keep_daily_backups_for_days' => 30,
            'keep_weekly_backups_for_weeks' => 8,
            'keep_monthly_backups_for_months' => 6,
            'keep_yearly_backups_for_years' => 0, // so closed accounts are gone from every backup within about six months (Privacy notice)
            'delete_oldest_backups_when_using_more_megabytes_than' => (int) env('BACKUP_MAX_MB', 20000),
        ],

        'tries' => 1,
        'retry_delay' => 0,
    ],

];
