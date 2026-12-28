<?php

namespace Tests\Feature;

use App\Models\Area;
use App\Models\Civic\Incident;
use App\Models\Civic\IncidentType;
use App\Models\User;
use Database\Seeders\IncidentTypeSeeder;
use Database\Seeders\NewsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** The live board on /alerts: figures, one day at a time, most serious first. */
class AlertBoardTest extends TestCase
{
    use RefreshDatabase;

    private int $number = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([IncidentTypeSeeder::class, NewsSeeder::class]);
        $this->travelTo(Carbon::parse('2026-12-28 09:00'));
    }

    private function alert(string $title, string $published, array $extra = []): Incident
    {
        return Incident::create($extra + [
            'reference_no' => 'MLK-2026-'.str_pad((string) ++$this->number, 6, '0', STR_PAD_LEFT),
            'reporter_id' => User::factory()->create()->id,
            'incident_type_id' => IncidentType::where('slug', 'flood')->value('id'),
            'latitude' => 2.1953, 'longitude' => 102.2471,
            'occurred_at' => $published,
            'title' => $title, 'description' => 'Sample.',
            'status' => Incident::VERIFIED, 'severity' => 'medium',
            'public_title' => ['en' => $title], 'public_summary' => ['en' => 'Sample.'],
            'alert_published_at' => $published,
        ]);
    }

    public function test_the_board_counts_active_new_and_resolved_alerts(): void
    {
        $this->alert('Old but active', '2026-12-07 17:00');
        $this->alert('Just after midnight', '2026-12-27 00:05', ['incident_type_id' => IncidentType::where('slug', 'fire')->value('id')]);
        $this->alert('Late at night', '2026-12-26 23:55', ['status' => Incident::CLOSED, 'resolved_at' => '2026-12-27 08:00']);
        $this->alert('Resolved long ago', '2026-11-01 10:00', ['status' => Incident::CLOSED, 'resolved_at' => '2026-11-02 10:00']);
        $this->alert('Never published', '2026-12-28 08:00', ['alert_published_at' => null]);

        $data = $this->getJson('/api/v1/public/alerts/summary')->assertOk()
            ->assertJsonPath('data.active', 2)->assertJsonPath('data.new_7_days', 2)->assertJsonPath('data.resolved_7_days', 1)
            ->assertJsonPath('data.types', ['flood' => 1, 'fire' => 1])->json('data');

        $this->assertSame(['2026-12-22', '2026-12-28'], [$data['days'][0]['date'], $data['days'][6]['date']]);
        $this->assertSame([0, 0, 0, 0, 1, 1, 0], array_column($data['days'], 'count'));
    }

    public function test_the_board_can_be_kept_to_one_area(): void
    {
        $area = Area::whereNotNull('parent_id')->firstOrFail();
        $this->alert('Here', '2026-12-28 08:00', ['area_id' => $area->id]);
        $this->alert('Elsewhere', '2026-12-28 08:00');

        $this->getJson("/api/v1/public/alerts/summary?area={$area->slug}")->assertOk()->assertJsonPath('data.active', 1)->assertJsonPath('data.new_7_days', 1);
        $this->getJson('/api/v1/public/alerts/summary?area=nowhere')->assertOk()->assertJsonPath('data.active', 0)->assertJsonPath('data.types', []);
    }

    public function test_one_day_shows_everything_published_that_day(): void
    {
        $this->alert('Active that day', '2026-12-26 08:00');
        $this->alert('Resolved since', '2026-12-26 23:59:30', ['status' => Incident::CLOSED, 'resolved_at' => '2026-12-27 08:00']);
        $this->alert('Next day', '2026-12-27 00:00');

        $this->getJson('/api/v1/public/alerts?date=2026-12-26')->assertOk()->assertJsonPath('meta.total', 2);
        $this->getJson('/api/v1/public/alerts?date=2026-12-26&state=active')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/public/alerts/pins?date=2026-12-26')->assertOk()->assertJsonCount(2, 'data');
        // not a real day: the list is not narrowed
        $this->getJson('/api/v1/public/alerts?date=2026-02-31')->assertOk()->assertJsonPath('meta.total', 2);
    }

    public function test_most_serious_first(): void
    {
        $this->alert('Critical, old', '2026-12-20 08:00', ['severity' => 'critical']);
        $this->alert('Low, new', '2026-12-28 08:00', ['severity' => 'low']);
        $this->alert('High, older', '2026-12-26 08:00', ['severity' => 'high']);
        $this->alert('High, newer', '2026-12-27 08:00', ['severity' => 'high']);

        $titles = fn (string $query) => array_column($this->getJson("/api/v1/public/alerts{$query}")->assertOk()->json('data'), 'title');
        $this->assertSame(['Critical, old', 'High, newer', 'High, older', 'Low, new'], $titles('?sort=severity'));
        $this->assertSame('Low, new', $titles('')[0]);
    }
}
