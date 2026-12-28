<?php

namespace Tests\Feature;

use App\Models\Events\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** The day row on Events, one day's events, and events on the map. */
class EventDaysTest extends TestCase
{
    use RefreshDatabase;

    private function event(string $title, string $starts, ?string $ends, array $extra = []): Event
    {
        return Event::create($extra + ['slug' => Event::uniqueSlug($title), 'title' => ['en' => $title], 'excerpt' => ['en' => 'x'], 'kind' => 'music', 'starts_at' => $starts, 'ends_at' => $ends,
            'price_type' => 'free', 'cta_kind' => 'none', 'cta_label' => 'info', 'status' => Event::PUBLISHED, 'published_at' => now()]);
    }

    public function test_the_day_row_matches_what_each_day_lists(): void
    {
        $this->travelTo(Carbon::parse('2026-12-28 09:00'));
        $this->event('Party', '2026-12-31 20:00', '2027-01-01 01:00');
        $this->event('Run', '2027-01-01 07:00', '2027-01-01 10:00');
        $this->event('Fair', '2026-12-30 10:00', '2027-01-02 22:00');
        $this->event('Talk', '2026-12-29 15:00', null);

        $days = $this->getJson('/api/v1/public/events/front')->assertOk()->json('data.days');
        $this->assertSame([0, 1, 1, 2, 2, 1, 0], array_column($days, 'count'));
        foreach ($days as $day) {
            $this->getJson("/api/v1/public/events?date={$day['date']}")->assertOk()->assertJsonPath('meta.total', $day['count']);
        }
        $this->getJson('/api/v1/public/events?date=nonsense')->assertUnprocessable();
    }

    public function test_only_events_with_a_spot_that_are_not_over_are_on_the_map(): void
    {
        $this->travelTo(Carbon::parse('2026-12-28 09:00'));
        $this->event('Here', '2026-12-31 20:00', null, ['latitude' => 2.19, 'longitude' => 102.24]);
        $this->event('No spot', '2026-12-31 20:00', null);
        $this->event('Over', '2026-12-01 20:00', null, ['latitude' => 2.19, 'longitude' => 102.24]);
        $this->getJson('/api/v1/public/events/pins')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Here')->assertJsonPath('data.0.latitude', 2.19);
    }
}
