<?php

namespace Tests\Feature;

use App\Jobs\SendPush;
use App\Models\Civic\Incident;
use App\Models\Push\PushDevice;
use App\Models\User;
use App\Notifications\Channels\PushChannel;
use App\Notifications\IncidentUpdateNotification;
use App\Services\Push\ExpoPush;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PushTest extends TestCase
{
    use RefreshDatabase;

    private const TOKEN = 'ExponentPushToken[abc123XYZ]';

    public function test_a_phone_registers_without_signing_in_and_links_to_the_reader_when_signed_in(): void
    {
        $this->postJson('/api/v1/devices', ['token' => 'not-a-token', 'platform' => 'ios'])->assertUnprocessable();

        $this->postJson('/api/v1/devices', ['token' => self::TOKEN, 'platform' => 'android', 'breaking_news' => false])
            ->assertOk()->assertJsonPath('data.signed_in', false)->assertJsonPath('data.breaking_news', false);

        $reader = User::factory()->create();
        $token = $reader->createToken('app', ['*'])->plainTextToken;
        $this->withToken($token)->postJson('/api/v1/devices', ['token' => self::TOKEN, 'platform' => 'android'])
            ->assertOk()->assertJsonPath('data.signed_in', true)->assertJsonPath('data.breaking_news', false);
        $this->assertSame($reader->id, PushDevice::first()->user_id);
        $this->assertCount(1, PushDevice::all());

        // signing out with the push token unlinks the phone
        $this->withToken($token)->postJson('/api/v1/auth/logout', ['push_token' => self::TOKEN])->assertOk();
        $this->assertNull(PushDevice::first()->user_id);

        $this->deleteJson('/api/v1/devices/'.self::TOKEN)->assertOk();
        $this->assertCount(0, PushDevice::all());
    }

    public function test_a_half_finished_sign_in_does_not_link_the_phone(): void
    {
        $reader = User::factory()->create();
        $token = $reader->createToken('app', ['verify'])->plainTextToken;
        $this->withToken($token)->postJson('/api/v1/devices', ['token' => self::TOKEN, 'platform' => 'ios'])
            ->assertOk()->assertJsonPath('data.signed_in', false);
    }

    public function test_report_updates_go_to_the_reporters_phone_only_when_they_have_one(): void
    {
        $reader = User::factory()->create();
        $notification = new IncidentUpdateNotification(new Incident(['reference_no' => 'MLK-2026-000001', 'title' => 'Pothole']), 'The team needs more details');
        $this->assertSame(['mail'], $notification->via($reader));

        PushDevice::create(['user_id' => $reader->id, 'token' => self::TOKEN, 'platform' => 'ios']);
        $this->assertContains(PushChannel::class, $notification->via($reader));
        $this->assertSame(['type' => 'report', 'ref' => 'MLK-2026-000001'], $notification->toPush($reader)['data']);

        Bus::fake([SendPush::class]);
        (new PushChannel)->send($reader, $notification);
        Bus::assertDispatched(SendPush::class, fn (SendPush $job) => $job->userId === $reader->id && $job->topic === 'report_updates');
    }

    public function test_expo_tickets_remove_phones_that_uninstalled_the_app(): void
    {
        config(['services.expo.push_enabled' => true]);
        PushDevice::create(['token' => self::TOKEN, 'platform' => 'ios']);
        PushDevice::create(['token' => 'ExponentPushToken[gone]', 'platform' => 'android']);
        PushDevice::create(['token' => 'ExponentPushToken[muted]', 'platform' => 'android', 'breaking_news' => false]);
        Http::fake([ExpoPush::URL => Http::response(['data' => [
            ['status' => 'ok', 'id' => 'a'],
            ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']],
        ]])]);

        (new SendPush('breaking_news', 'Breaking: Fire', 'Developing story', ['type' => 'article', 'slug' => 'fire']))->handle(app(ExpoPush::class));

        Http::assertSent(fn ($request) => count($request->data()) === 2 && $request[0]['data']['slug'] === 'fire');
        $this->assertSame([self::TOKEN, 'ExponentPushToken[muted]'], PushDevice::orderBy('id')->pluck('token')->all());
    }
}
