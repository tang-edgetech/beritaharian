<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\User;
use App\Services\Directory\BusinessService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Real Melaka places (food, drinks and businesses around Kota Laksamana and Melaka Raya), researched from
 * public pages in December 2026. The data is in data/melaka-places.json, with the sources used for each.
 * Safe to run again: a place whose web address already exists is left alone, so staff edits are kept.
 * Each place is unclaimed, so its owner can claim it and keep the details up to date.
 */
class MelakaListingsSeeder extends Seeder
{
    private const DAYS = ['sun' => 0, 'mon' => 1, 'tue' => 2, 'wed' => 3, 'thu' => 4, 'fri' => 5, 'sat' => 6];

    public function run(): void
    {
        $places = json_decode((string) file_get_contents(__DIR__.'/data/melaka-places.json'), true, flags: JSON_THROW_ON_ERROR);
        $staff = self::desk();
        $service = app(BusinessService::class);

        foreach ($places as $place) {
            $slug = Str::slug($place['name']);
            $sector = Sector::where('slug', $place['sub_category'])->first();
            if (! $sector || Business::withTrashed()->where('slug', $slug)->exists()) {
                continue;
            }

            $service->save(null, [
                'sector' => $sector->slug,
                'name' => $place['name'],
                'slug' => $slug,
                'description' => $place['description'] ?? '',
                'details' => $this->details($sector, $place['details'] ?? []),
                'contacts' => array_filter($place['contacts'] ?? []),
                'status' => Business::ACTIVE,
                'locations' => collect($place['branches'])->values()->map(fn (array $b, int $i) => [
                    'label' => $b['label'] ?? null,
                    'address' => $b['address'],
                    'postcode' => $b['postcode'] ?? null,
                    'area' => Area::where('slug', $b['area'] ?? '')->exists() ? $b['area'] : null,
                    'latitude' => $b['latitude'],
                    'longitude' => $b['longitude'],
                    'phone' => $b['phone'] ?? null,
                    'hours_note' => $b['hours_note'] ?? null,
                    'is_primary' => $i === 0,
                    'hours' => $this->hours($b['hours'] ?? []),
                ])->all(),
            ], $staff);
        }
    }

    /** The account that researched listings and news briefs are credited to. It can't be signed in to until an admin gives it a password. */
    public static function desk(): User
    {
        $user = User::firstOrCreate(['email' => 'desk@cendolsatay.local'], [
            'name' => 'Cendol Satay Desk',
            'password' => Str::password(40),
            'status' => User::STATUS_ACTIVE,
            'email_verified_at' => now(),
        ]);
        $user->hasRole('journalist') || $user->assignRole('journalist');

        return $user;
    }

    /** Keeps only details the category asks for, and only choices it offers. */
    private function details(Sector $sector, array $details): array
    {
        $out = [];
        foreach ($sector->fields() as $field) {
            $value = $details[$field['key']] ?? null;
            if ($value === null) {
                continue;
            }
            $options = $field['options'] ?? [];
            $out[$field['key']] = match ($field['type']) {
                'multiselect' => array_values(array_intersect((array) $value, $options)) ?: null,
                'select' => in_array($value, $options, true) ? $value : null,
                'boolean' => (bool) $value,
                'number' => is_numeric($value) ? $value + 0 : null,
                default => $value,
            };
        }

        return array_filter($out, fn ($v) => $v !== null);
    }

    /** [{days: "Mon-Sat" | "Mon,Wed" | "Daily", opens, closes}] → one row per day. */
    private function hours(array $rows): array
    {
        $out = [];
        foreach ($rows as $row) {
            foreach ($this->days((string) $row['days']) as $day) {
                $out[] = ['day' => $day, 'opens' => $row['opens'], 'closes' => $row['closes'] === '00:00' ? '24:00' : $row['closes']];
            }
        }

        return $out;
    }

    private function days(string $text): array
    {
        $text = strtolower(trim($text));
        if (in_array($text, ['daily', 'mon-sun', 'everyday', 'every day'], true)) {
            return range(0, 6);
        }
        $days = [];
        foreach (preg_split('/\s*,\s*/', $text) as $part) {
            if (str_contains($part, '-')) {
                [$from, $to] = array_map(fn ($d) => self::DAYS[substr(trim($d), 0, 3)] ?? null, explode('-', $part, 2));
                if ($from === null || $to === null) {
                    continue;
                }
                $d = $from;
                $days[] = $d;
                while ($d !== $to) {
                    $d = ($d + 1) % 7;
                    $days[] = $d;
                }
            } elseif (isset(self::DAYS[substr($part, 0, 3)])) {
                $days[] = self::DAYS[substr($part, 0, 3)];
            }
        }

        return array_values(array_unique($days));
    }
}
