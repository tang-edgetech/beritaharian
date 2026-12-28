<?php

namespace Tests\Feature;

use App\Models\Civic\Incident;
use App\Models\Civic\IncidentType;
use App\Models\User;
use App\Notifications\IncidentUpdateNotification;
use App\Services\Civic\IncidentService;
use Database\Seeders\IncidentTypeSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Alerts about things that pass end after a day unless someone nearby says they're still there. */
class AlertExpiryTest extends TestCase
{
    use RefreshDatabase;

    private const HERE = ['lat' => 2.1960, 'lng' => 102.2480];

    private const FAR = ['lat' => 2.3800, 'lng' => 102.2100];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, IncidentTypeSeeder::class]);
        Notification::fake();
    }

    private function report(string $type = 'flood'): Incident
    {
        return Incident::create([
            'reference_no' => 'MLK-2026-'.str_pad((string) random_int(1, 999999), 6, '0', STR_PAD_LEFT),
            'reporter_id' => User::factory()->create()->id,
            'incident_type_id' => IncidentType::where('slug', $type)->value('id'),
            'latitude' => 2.1953, 'longitude' => 102.2471,
            'occurred_at' => now()->subHour(),
            'title' => 'Flood', 'description' => 'Water on the road near the shops.',
            'status' => Incident::INVESTIGATING, 'severity' => 'medium',
        ])->fresh();
    }

    private function staff(): User
    {
        $boss = User::factory()->create()->assignRole('super-admin');
        $boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();

        return $boss;
    }

    private function published(string $type = 'flood'): Incident
    {
        $incident = $this->report($type);
        app(IncidentService::class)->verify($incident, $this->staff(), ['publish_alert' => true, 'public_title' => 'Flooding', 'public_summary' => 'Avoid the road.']);

        return $incident->fresh();
    }

    private function answer(Incident $alert, string $status, array $at = [])
    {
        Sanctum::actingAs(User::factory()->create(), ['*']);

        return $this->putJson("/api/v1/me/alerts/{$alert->reference_no}/reactions/status", ['status' => $status] + $at);
    }

    public function test_a_flood_ends_after_a_day_and_a_streetlight_does_not(): void
    {
        $flood = $this->published();
        $light = $this->published('streetlight');
        $this->assertEqualsWithDelta(now()->addDay()->timestamp, $flood->expires_at->timestamp, 5);
        $this->assertNull($light->expires_at);

        $this->travel(25)->hours();
        // gone from the active list at once, before the scheduler has run
        $this->getJson('/api/v1/public/alerts')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.ref', $light->reference_no);
        $this->getJson('/api/v1/public/alerts?state=resolved')->assertJsonPath('data.0.ref', $flood->reference_no)->assertJsonPath('data.0.expired', true);
        $this->getJson('/api/v1/public/alerts/summary')->assertJsonPath('data.active', 1)->assertJsonPath('data.resolved_7_days', 1);
        $this->answer($flood, 'still_there', self::HERE)->assertUnprocessable()->assertJsonPath('code', 'ALERT_RESOLVED');

        $this->assertSame(1, app(IncidentService::class)->endExpiredAlerts());
        $this->assertSame(0, app(IncidentService::class)->endExpiredAlerts());
        $flood->refresh();
        $this->assertSame(Incident::CLOSED, $flood->status);
        $this->assertTrue($flood->resolved_at->equalTo($flood->expires_at));
        $this->getJson("/api/v1/public/alerts/{$flood->reference_no}")->assertJsonPath('data.state', 'resolved')->assertJsonPath('data.expired', true);
        Notification::assertSentTo($flood->reporter, IncidentUpdateNotification::class, fn ($n) => $n->headline === 'The alert from your report has ended');
    }

    public function test_only_an_answer_from_nearby_that_its_still_there_keeps_it_up(): void
    {
        $alert = $this->published();
        $first = $alert->expires_at;
        $this->travel(20)->hours();

        $this->answer($alert, 'still_there')->assertOk();
        $this->answer($alert, 'getting_worse', self::FAR)->assertOk();
        $this->answer($alert, 'cleared', self::HERE)->assertOk();
        $this->assertTrue($alert->fresh()->expires_at->equalTo($first));

        $updated = $alert->fresh()->updated_at;
        $this->answer($alert, 'still_there', self::HERE)->assertOk()->assertJsonPath('data.statuses.0.count', 2)->assertJsonPath('data.statuses.0.nearby', 1);
        $this->assertEqualsWithDelta(now()->addDay()->timestamp, $alert->fresh()->expires_at->timestamp, 5);
        $this->assertTrue($alert->fresh()->updated_at->equalTo($updated));

        $this->travel(10)->hours();
        $this->getJson('/api/v1/public/alerts')->assertJsonPath('meta.total', 1);
        $this->travel(15)->hours();
        $this->getJson('/api/v1/public/alerts')->assertJsonPath('meta.total', 0);
    }

    public function test_only_people_nearby_are_asked(): void
    {
        $alert = $this->published();
        $this->getJson('/api/v1/public/alerts/nearby?'.http_build_query(self::HERE))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ref', $alert->reference_no);
        $this->getJson('/api/v1/public/alerts/nearby?'.http_build_query(self::FAR))->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/public/alerts/nearby')->assertUnprocessable();
        $this->travel(25)->hours();
        $this->getJson('/api/v1/public/alerts/nearby?'.http_build_query(self::HERE))->assertJsonCount(0, 'data');
    }

    public function test_staff_can_keep_it_up_and_set_the_time_per_type(): void
    {
        $alert = $this->published();
        $light = $this->published('streetlight');
        $this->travel(23)->hours();
        Sanctum::actingAs($this->staff(), ['*']);
        $this->postJson("/api/v1/admin/incidents/{$alert->reference_no}/action", ['action' => 'extend'])->assertOk();
        $this->assertEqualsWithDelta(now()->addDay()->timestamp, $alert->fresh()->expires_at->timestamp, 5);
        $this->postJson("/api/v1/admin/incidents/{$light->reference_no}/action", ['action' => 'extend'])->assertStatus(422);

        $type = ['name' => 'Flood', 'icon' => 'waves', 'color' => 'satay', 'default_severity' => 'high'];
        $this->putJson('/api/v1/admin/incident-types/flood', $type + ['expires_after_hours' => 48])->assertOk()->assertJsonPath('data.expires_after_hours', 48);
        // leaving it out keeps it; null means alerts stay up
        $this->putJson('/api/v1/admin/incident-types/flood', $type)->assertOk()->assertJsonPath('data.expires_after_hours', 48);
        $this->putJson('/api/v1/admin/incident-types/flood', $type + ['expires_after_hours' => null])->assertOk()->assertJsonPath('data.expires_after_hours', null);
        $this->assertNull($this->published()->expires_at);
    }
}
