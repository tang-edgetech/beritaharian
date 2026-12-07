<?php

namespace Tests\Feature;

use App\Models\Civic\Incident;
use App\Models\Civic\IncidentType;
use App\Models\User;
use App\Services\SettingService;
use Database\Seeders\IncidentTypeSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AlertReactionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, IncidentTypeSeeder::class]);
    }

    private function alert(string $status = Incident::VERIFIED): Incident
    {
        return Incident::create([
            'reference_no' => 'MLK-2026-'.str_pad((string) random_int(1, 999999), 6, '0', STR_PAD_LEFT),
            'reporter_id' => User::factory()->create()->id,
            'incident_type_id' => IncidentType::first()->id,
            'latitude' => 2.1953, 'longitude' => 102.2471,
            'occurred_at' => now()->subHour(),
            'title' => 'Flood', 'description' => 'Water on the road near the shops.',
            'status' => $status, 'severity' => 'medium',
            'public_title' => ['en' => 'Flooding on Jalan Hang Jebat'], 'public_summary' => ['en' => 'Avoid the road.'],
            'alert_published_at' => now()->subMinutes(30),
        ]);
    }

    public function test_readers_answer_once_and_everyone_sees_counts(): void
    {
        $alert = $this->alert();
        $url = "/api/v1/me/alerts/{$alert->reference_no}/reactions";
        [$a, $b] = User::factory()->count(2)->create();

        Sanctum::actingAs($a, ['*']);
        $this->putJson("{$url}/status", ['status' => 'still_there'])->assertOk()->assertJsonPath('data.mine.status', 'still_there');
        // changing your answer replaces it, so you still count once
        $this->putJson("{$url}/status", ['status' => 'cleared'])->assertOk()
            ->assertJsonPath('data.statuses.0.count', 0)->assertJsonPath('data.statuses.2.count', 1);
        $this->postJson("{$url}/agree")->assertOk()->assertJsonPath('data.mine.agreed', true)->assertJsonPath('data.agree', 1);

        Sanctum::actingAs($b, ['*']);
        $this->putJson("{$url}/status", ['status' => 'cleared'])->assertOk();
        $this->postJson("{$url}/agree")->assertOk()->assertJsonPath('data.agree', 2);
        $this->postJson("{$url}/agree")->assertOk()->assertJsonPath('data.agree', 1)->assertJsonPath('data.mine.agreed', false);
        $this->putJson("{$url}/status", ['status' => 'made_up'])->assertUnprocessable();

        $this->getJson("/api/v1/public/alerts/{$alert->reference_no}/reactions")->assertOk()
            ->assertJsonPath('data.statuses.2.count', 2)->assertJsonPath('data.agree', 1)->assertJsonMissingPath('data.mine');
    }

    public function test_old_answers_fade_and_resolved_alerts_only_take_agree(): void
    {
        $alert = $this->alert();
        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->putJson("/api/v1/me/alerts/{$alert->reference_no}/reactions/status", ['status' => 'still_there'])->assertOk();

        $this->travel(25)->hours();
        $this->getJson("/api/v1/public/alerts/{$alert->reference_no}/reactions")->assertJsonPath('data.statuses.0.count', 0);

        $closed = $this->alert(Incident::CLOSED);
        $this->putJson("/api/v1/me/alerts/{$closed->reference_no}/reactions/status", ['status' => 'still_there'])
            ->assertUnprocessable()->assertJsonPath('code', 'ALERT_RESOLVED');
        $this->postJson("/api/v1/me/alerts/{$closed->reference_no}/reactions/agree")->assertOk();
    }

    public function test_switching_reactions_off_and_unpublished_reports(): void
    {
        $alert = $this->alert();
        app(SettingService::class)->update('reports', ['reactions_enabled' => false]);
        Sanctum::actingAs(User::factory()->create(), ['*']);

        $this->getJson("/api/v1/public/alerts/{$alert->reference_no}/reactions")->assertOk()->assertJsonPath('data.enabled', false);
        $this->postJson("/api/v1/me/alerts/{$alert->reference_no}/reactions/agree")->assertForbidden();

        $private = $this->alert();
        $private->update(['alert_published_at' => null]);
        $this->getJson("/api/v1/public/alerts/{$private->reference_no}/reactions")->assertNotFound();
    }
}
