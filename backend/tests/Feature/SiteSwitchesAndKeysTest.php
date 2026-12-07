<?php

namespace Tests\Feature;

use App\Models\Billing\PaymentCredential;
use App\Models\User;
use App\Services\Payments\GatewayKeys;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Spatie\Activitylog\Models\Activity;
use Tests\TestCase;

/** The marquee on/off switch, tracking IDs in Settings › Extra, and payment gateway keys in Settings › Payments. */
class SiteSwitchesAndKeysTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->admin = User::factory()->create(['password' => 'Correct-Horse-9']);
        $this->admin->assignRole('super-admin');
        $this->admin->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        config([
            'payments.billplz.api_key' => null, 'payments.billplz.collection_id' => null, 'payments.billplz.x_signature_key' => null, 'payments.billplz.sandbox' => true,
            'payments.paypal.client_id' => 'env-client-id-0000000000', 'payments.paypal.client_secret' => null, 'payments.paypal.sandbox' => true,
        ]);
    }

    public function test_the_marquee_can_be_hidden_from_the_public_site(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $this->postJson('/api/v1/admin/marquee', ['kind' => 'notice', 'text' => 'Pasar malam tonight', 'action_type' => 'none'])->assertCreated();
        $this->assertCount(1, $this->getJson('/api/v1/public/marquee')->json('data'));

        $this->putJson('/api/v1/admin/marquee/visibility', ['enabled' => false])->assertOk();
        $this->getJson('/api/v1/admin/marquee/visibility')->assertJsonPath('data.enabled', false);
        $this->assertSame([], $this->getJson('/api/v1/public/marquee')->json('data'));

        $this->putJson('/api/v1/admin/marquee/visibility', ['enabled' => true])->assertOk();
        $this->assertCount(1, $this->getJson('/api/v1/public/marquee')->json('data'));
    }

    public function test_tracking_ids_are_checked_and_public(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $this->putJson('/api/v1/admin/settings/extra', ['google_analytics_id' => 'UA-123', 'google_site_verification' => '<meta name="x">'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['google_analytics_id', 'google_site_verification']);

        $this->putJson('/api/v1/admin/settings/extra', [
            'google_site_verification' => 'aBcD1234_efGh-5678',
            'google_analytics_id' => 'G-ABC123XYZ',
            'meta_pixel_id' => '123456789012345',
            'clarity_project_id' => 'abcd1234ef',
            'items_per_page_default' => 25,
        ])->assertOk();

        $this->getJson('/api/v1/settings/public')
            ->assertJsonPath('data.extra.google_analytics_id', 'G-ABC123XYZ')
            ->assertJsonPath('data.extra.meta_pixel_id', '123456789012345')
            ->assertJsonMissingPath('data.extra.items_per_page_default');
    }

    public function test_gateway_keys_are_write_only_encrypted_and_need_the_password(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $secret = 'sk-billplz-secret-key-ABCD9876';

        // the password is asked for every time
        $this->putJson('/api/v1/admin/payment-gateways/billplz', ['values' => ['api_key' => $secret]])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->putJson('/api/v1/admin/payment-gateways/billplz', ['password' => 'wrong', 'values' => ['api_key' => $secret]])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        // keys are checked
        $this->putJson('/api/v1/admin/payment-gateways/billplz', ['password' => 'Correct-Horse-9', 'values' => ['api_key' => 'short key!']])
            ->assertUnprocessable()->assertJsonValidationErrors('values.api_key');

        $response = $this->putJson('/api/v1/admin/payment-gateways/billplz', [
            'password' => 'Correct-Horse-9',
            'values' => ['api_key' => $secret, 'collection_id' => 'abc_123', 'x_signature_key' => 'S-xsig-0000000000000000000000'],
        ])->assertOk();

        // the secret never comes back, only its last four characters
        $this->assertStringNotContainsString($secret, $response->getContent());
        $response->assertJsonPath('data.configured', true)
            ->assertJsonPath('data.fields.0.source', 'admin')
            ->assertJsonPath('data.fields.0.hint', '••••9876')
            ->assertJsonPath('data.fields.1.value', 'abc_123');
        $this->assertStringNotContainsString($secret, $this->getJson('/api/v1/admin/payment-gateways')->getContent());

        // stored encrypted, used by the gateway client
        $this->assertStringNotContainsString($secret, (string) PaymentCredential::where('key', 'api_key')->value('value'));
        $this->assertSame($secret, app(GatewayKeys::class)->get('billplz', 'api_key'));

        // the activity log names what changed, never the values
        $log = Activity::query()->latest('id')->first();
        $this->assertStringNotContainsString($secret, json_encode($log->properties));

        // .env still fills keys that are not saved here; removing a saved key falls back to it
        $paypal = collect($this->getJson('/api/v1/admin/payment-gateways')->json('data'))->firstWhere('key', 'paypal');
        $this->assertSame('env', $paypal['fields'][0]['source']);
        $this->putJson('/api/v1/admin/payment-gateways/billplz', ['password' => 'Correct-Horse-9', 'clear' => ['api_key']])
            ->assertOk()->assertJsonPath('data.configured', false)->assertJsonPath('data.fields.0.source', null);

        // going live is saved as a setting of the gateway
        $this->putJson('/api/v1/admin/payment-gateways/paypal', ['password' => 'Correct-Horse-9', 'sandbox' => false])
            ->assertOk()->assertJsonPath('data.sandbox', false);
    }

    public function test_test_keys_reports_what_the_gateway_said(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $this->putJson('/api/v1/admin/payment-gateways/paypal', ['password' => 'Correct-Horse-9', 'values' => ['client_secret' => 'paypal-secret-000000000000']])->assertOk();

        Http::fake(['*/v1/oauth2/token' => Http::sequence()->push(['error' => 'invalid_client'], 401)->push(['access_token' => 'x'], 200)]);
        $this->postJson('/api/v1/admin/payment-gateways/paypal/test')->assertUnprocessable()->assertJsonPath('message', fn ($m) => str_contains($m, 'Sandbox tab'));

        $this->postJson('/api/v1/admin/payment-gateways/paypal/test')->assertOk();
    }

    public function test_people_without_settings_access_cannot_see_keys(): void
    {
        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->getJson('/api/v1/admin/payment-gateways')->assertForbidden();
        $this->putJson('/api/v1/admin/payment-gateways/paypal', ['password' => 'password', 'sandbox' => false])->assertForbidden();
    }
}
