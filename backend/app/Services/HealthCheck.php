<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Quick checks that the API can do its job. Used by /api/v1/health and `php artisan app:launch-check`.
 * "fail" means readers are affected now; "warn" means something has stopped in the background.
 */
class HealthCheck
{
    public const OK = 'ok';

    public const WARN = 'warn';

    public const FAIL = 'fail';

    /** Cache key the scheduler writes every minute (routes/console.php). */
    public const HEARTBEAT = 'health:scheduler-heartbeat';

    /** @return array<string, array{status: string, message: string}> */
    public function run(): array
    {
        return [
            'database' => $this->database(),
            'cache' => $this->cache(),
            'storage' => $this->storage(),
            'scheduler' => $this->scheduler(),
            'queue' => $this->queue(),
            'backups' => $this->backups(),
            'disk_space' => $this->diskSpace(),
        ];
    }

    /** @param array<string, array{status: string}> $checks */
    public function overall(array $checks): string
    {
        $statuses = array_column($checks, 'status');

        return in_array(self::FAIL, $statuses, true) ? self::FAIL : (in_array(self::WARN, $statuses, true) ? self::WARN : self::OK);
    }

    private function database(): array
    {
        try {
            DB::select('select 1');

            return $this->result(self::OK, 'Connected.');
        } catch (Throwable) {
            return $this->result(self::FAIL, 'Can’t reach the database.');
        }
    }

    private function cache(): array
    {
        try {
            $key = 'health:probe:'.Str::random(8);
            Cache::put($key, 'yes', 10);
            $ok = Cache::get($key) === 'yes';
            Cache::forget($key);

            return $ok ? $this->result(self::OK, 'Working.') : $this->result(self::FAIL, 'The cache didn’t keep a value.');
        } catch (Throwable) {
            return $this->result(self::FAIL, 'The cache isn’t working.');
        }
    }

    private function storage(): array
    {
        try {
            $disk = Storage::disk('local');
            $path = 'health-probe.txt';
            $disk->put($path, 'ok');
            $disk->delete($path);

            return $this->result(self::OK, 'Files can be saved.');
        } catch (Throwable) {
            return $this->result(self::FAIL, 'Files can’t be saved in storage/app.');
        }
    }

    private function scheduler(): array
    {
        $last = Cache::get(self::HEARTBEAT);
        if (! $last) {
            return $this->result(self::WARN, 'The scheduler hasn’t run yet. Check the cron job.');
        }
        $minutes = (int) floor((now()->timestamp - (int) $last) / 60);

        return $minutes <= 5
            ? $this->result(self::OK, 'Last ran '.($minutes < 1 ? 'under a minute' : $minutes.' min').' ago.')
            : $this->result(self::WARN, "Last ran {$minutes} minutes ago. Check the cron job.");
    }

    private function queue(): array
    {
        try {
            if (config('queue.default') !== 'database') {
                return $this->result(self::OK, 'Not using the database queue.');
            }
            $oldest = DB::table(config('queue.connections.database.table', 'jobs'))->whereNull('reserved_at')->min('available_at');
            $failed = DB::table(config('queue.failed.table', 'failed_jobs'))->where('failed_at', '>=', now()->subDay())->count();
            $waiting = $oldest ? (int) floor((now()->timestamp - (int) $oldest) / 60) : 0;

            if ($waiting > 15) {
                return $this->result(self::WARN, "Emails and jobs have been waiting {$waiting} minutes.");
            }
            if ($failed > 0) {
                return $this->result(self::WARN, "{$failed} job(s) failed in the last day. See `php artisan queue:failed`.");
            }

            return $this->result(self::OK, 'Nothing stuck.');
        } catch (Throwable) {
            return $this->result(self::WARN, 'Couldn’t read the job queue.');
        }
    }

    private function backups(): array
    {
        $disks = (array) config('backup.backup.destination.disks', []);
        if ($disks === []) {
            return $this->result(self::WARN, 'No backup destination is set.');
        }
        try {
            $folder = (string) config('backup.backup.name');
            $times = [];
            foreach ($disks as $name) {
                $disk = Storage::disk($name);
                $latest = collect($disk->files($folder))->filter(fn ($f) => str_ends_with($f, '.zip'))
                    ->map(fn ($f) => $disk->lastModified($f))->max();
                $times[$name] = $latest;
            }
            $missing = array_keys(array_filter($times, fn ($t) => ! $t));
            if ($missing) {
                return $this->result(self::WARN, 'No backup found on: '.implode(', ', $missing).'.');
            }
            $hours = (int) floor((now()->timestamp - min($times)) / 3600);

            return $hours <= 26
                ? $this->result(self::OK, "Newest backup is {$hours} h old on ".implode(', ', $disks).'.')
                : $this->result(self::WARN, "The newest backup is {$hours} hours old.");
        } catch (Throwable) {
            return $this->result(self::WARN, 'Couldn’t reach the backup storage.');
        }
    }

    private function diskSpace(): array
    {
        $free = @disk_free_space(storage_path());
        if ($free === false) {
            return $this->result(self::OK, 'Unknown.');
        }
        $gb = round($free / 1024 ** 3, 1);

        return $gb < 1
            ? $this->result(self::WARN, "Only {$gb} GB free.")
            : $this->result(self::OK, "{$gb} GB free.");
    }

    /** @return array{status: string, message: string} */
    private function result(string $status, string $message): array
    {
        return ['status' => $status, 'message' => $message];
    }
}
