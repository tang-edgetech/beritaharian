<?php

namespace Tests\Feature;

use App\Models\SocialAccount;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Mockery;
use Tests\TestCase;

class SocialSignInTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        config([
            'services.web.url' => 'http://site.test',
            'services.google.client_id' => 'id', 'services.google.client_secret' => 'secret',
            'services.facebook.client_id' => null, 'services.apple.client_id' => null,
        ]);
    }

    private function fakeGoogle(array $raw): void
    {
        $user = (new SocialiteUser)->setRaw($raw)->map(['id' => $raw['sub'], 'name' => $raw['name'] ?? null, 'email' => $raw['email'] ?? null]);
        $driver = Mockery::mock();
        $driver->shouldReceive('stateless')->andReturnSelf();
        $driver->shouldReceive('user')->andReturn($user);
        Socialite::shouldReceive('driver')->with('google')->andReturn($driver);
    }

    /** Starts a sign-in the way the redirect step would, returning the state. */
    private function started(array $extra = []): string
    {
        $state = str_repeat('s', 40);
        Cache::put("social:state:{$state}", ['provider' => 'google', 'lang' => 'ms', 'next' => '/places', 'remember' => false, 'nonce' => 'n'] + $extra, now()->addMinutes(10));

        return $state;
    }

    private function answer(string $state, ?string $cookie = null)
    {
        return $this->withUnencryptedCookie('cs_social_state', $cookie ?? $state)->get("/api/v1/auth/social/google/callback?state={$state}&code=abc");
    }

    private function codeFrom($response): string
    {
        parse_str((string) parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

        return $query['code'] ?? '';
    }

    public function test_only_providers_with_keys_are_offered(): void
    {
        $this->getJson('/api/v1/auth/social/providers')->assertOk()->assertExactJson(['data' => ['google']]);
        $this->get('/api/v1/auth/social/facebook/redirect')->assertNotFound();
    }

    public function test_a_new_reader_signs_up_with_google_and_gets_a_token_through_a_one_time_code(): void
    {
        $this->fakeGoogle(['sub' => 'g-1', 'name' => 'Siti Aminah', 'email' => 'Siti@Example.com', 'email_verified' => true]);
        $response = $this->answer($this->started());
        $response->assertRedirect();
        $this->assertStringStartsWith('http://site.test/ms/login/social?code=', $response->headers->get('Location'));

        $code = $this->codeFrom($response);
        $this->postJson('/api/v1/auth/social/exchange', ['code' => $code])->assertOk()->assertJsonPath('status', 'authenticated');
        // the code works once
        $this->postJson('/api/v1/auth/social/exchange', ['code' => $code])->assertUnprocessable();

        $user = User::where('email', 'siti@example.com')->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertTrue($user->hasRole('member'));
        $this->assertDatabaseHas('social_accounts', ['user_id' => $user->id, 'provider' => 'google', 'provider_user_id' => 'g-1']);
    }

    public function test_an_answer_from_another_browser_or_an_unknown_state_is_refused(): void
    {
        $this->fakeGoogle(['sub' => 'g-1', 'email' => 'a@example.com', 'email_verified' => true]);
        $state = $this->started();
        $this->answer($state, 'not-the-same')->assertRedirect('http://site.test/ms/login/social?error=expired');
        $this->assertSame(0, User::count());
    }

    public function test_an_existing_account_is_linked_only_when_google_confirmed_the_email(): void
    {
        $existing = User::factory()->create(['email' => 'ali@example.com']);

        $this->fakeGoogle(['sub' => 'g-2', 'email' => 'ali@example.com', 'email_verified' => false]);
        $this->answer($this->started())->assertRedirect('http://site.test/ms/login/social?error=unconfirmed_email');
        $this->assertSame(0, SocialAccount::count());
    }

    public function test_two_step_accounts_still_need_their_code(): void
    {
        $existing = User::factory()->create(['email' => 'staff@example.com']);
        $existing->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();

        $this->fakeGoogle(['sub' => 'g-3', 'email' => 'staff@example.com', 'email_verified' => true]);
        $code = $this->codeFrom($this->answer($this->started()));
        $this->postJson('/api/v1/auth/social/exchange', ['code' => $code])->assertOk()->assertJsonPath('status', 'two_factor_required');
    }
}
