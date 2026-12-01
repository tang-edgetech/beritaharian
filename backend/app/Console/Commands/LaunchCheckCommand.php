<?php

namespace App\Console\Commands;

use App\Services\LaunchCheck;
use Illuminate\Console\Command;

/** php artisan app:launch-check: a go-live checklist read from the real settings. Exits with 1 when something must be fixed. */
class LaunchCheckCommand extends Command
{
    protected $signature = 'app:launch-check';

    protected $description = 'Check the settings that must be right before going live';

    public function handle(LaunchCheck $check): int
    {
        $rows = $check->run();
        $icons = [LaunchCheck::PASS => '<fg=green>✔ ok</>', LaunchCheck::WARN => '<fg=yellow>! check</>', LaunchCheck::FAIL => '<fg=red>✘ fix</>'];

        $this->table(['Area', 'Item', '', 'What to do'], array_map(fn ($r) => [$r['group'], $r['item'], $icons[$r['status']], $r['advice']], $rows));

        $fails = count(array_filter($rows, fn ($r) => $r['status'] === LaunchCheck::FAIL));
        $warns = count(array_filter($rows, fn ($r) => $r['status'] === LaunchCheck::WARN));

        if ($fails > 0) {
            $this->error("{$fails} item(s) must be fixed before launch, and {$warns} to check.");

            return self::FAILURE;
        }
        $warns > 0 ? $this->warn("Ready to launch, with {$warns} item(s) worth a look.") : $this->info('Everything is ready to launch.');

        return self::SUCCESS;
    }
}
