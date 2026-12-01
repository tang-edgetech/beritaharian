<?php

namespace Tests\Feature;

use App\Jobs\SendPush;
use App\Models\Directory\Sector;
use App\Models\News\Category;
use App\Models\Push\PushDevice;
use App\Models\User;
use App\Notifications\OtpCodeNotification;
use App\Services\Directory\DetailSchema;
use App\Services\Directory\OpeningHours;
use App\Services\Push\ExpoPush;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MalayNamesSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Bahasa Melayu for readers: names, API messages, validation and emails. English stays the default. */
class LanguageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, MalayNamesSeeder::class]);
    }

    public function test_categories_come_in_malay_with_x_locale_ms_and_english_without_it(): void
    {
        $this->getJson('/api/v1/public/categories', ['X-Locale' => 'ms'])
            ->assertOk()
            ->assertHeader('Content-Language', 'ms')
            ->assertJsonFragment(['slug' => 'traffic', 'name' => 'Trafik & jalan raya']);

        $this->getJson('/api/v1/public/categories')
            ->assertOk()
            ->assertHeader('Content-Language', 'en')
            ->assertJsonFragment(['slug' => 'traffic', 'name' => 'Traffic & roads']);
    }

    public function test_malay_names_seeder_keeps_existing_translations_and_english(): void
    {
        $category = Category::where('slug', 'food')->first();
        $category->setTranslation('name', 'ms', 'Juadah')->save();

        $this->seed(MalayNamesSeeder::class);

        $category->refresh();
        $this->assertSame('Juadah', $category->getTranslation('name', 'ms'));
        $this->assertSame('Food', $category->getTranslation('name', 'en'));
    }

    public function test_friendly_and_validation_errors_are_in_malay(): void
    {
        $this->postJson('/api/v1/auth/login', ['login' => 'nobody@example.com', 'password' => 'not-the-password'], ['X-Locale' => 'ms'])
            ->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_CREDENTIALS')
            ->assertJsonPath('message', 'E-mel atau telefon dan kata laluan tidak sepadan. Sila cuba lagi.');

        $this->postJson('/api/v1/auth/login', [], ['X-Locale' => 'ms'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Sila semak ruangan yang ditanda.')
            ->assertJsonPath('errors.password.0', 'Sila isi ruangan kata laluan.');

        // custom messages in the controllers too
        $this->postJson('/api/v1/auth/register', ['name' => 'Siti', 'email' => 'siti@example.com', 'password' => 'nasi-lemak-2026', 'password_confirmation' => 'nasi-lemak-2026'], ['X-Locale' => 'ms'])
            ->assertStatus(422)
            ->assertJsonPath('errors.accept_terms.0', 'Sila terima terma penggunaan dan notis privasi untuk teruskan.');

        $this->getJson('/api/v1/public/articles/no-such-story', ['X-Locale' => 'ms'])
            ->assertNotFound()
            ->assertJsonPath('message', 'Kami tidak menemui berita itu. Mungkin ia telah dipindahkan atau diturunkan.');
    }

    public function test_english_messages_are_unchanged_without_the_header(): void
    {
        $this->postJson('/api/v1/auth/login', ['login' => 'nobody@example.com', 'password' => 'not-the-password'])
            ->assertStatus(422)
            ->assertJsonPath('message', "That email or phone and password don't match. Please try again.");

        $this->postJson('/api/v1/auth/login', [])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Please check the highlighted fields.')
            ->assertJsonPath('errors.password.0', 'The password field is required.');
    }

    public function test_otp_email_is_in_malay_for_a_reader_who_prefers_malay(): void
    {
        Notification::fake();
        $reader = User::factory()->create(['email' => 'aminah@example.com']);
        $reader->profile()->update(['preferred_locale' => 'ms']);

        // asked from the English site: the saved choice still wins
        $this->postJson('/api/v1/auth/password/forgot', ['login' => 'aminah@example.com'])->assertOk();

        Notification::assertSentOnDemand(OtpCodeNotification::class, function (OtpCodeNotification $notification) {
            $this->assertSame('ms', $notification->locale);

            // render it the way the mail channel does, in the notification's language
            $mail = $this->inLocale($notification->locale, fn () => $notification->toMail(new \stdClass));
            $this->assertSame("Kod Cendol Satay anda: {$notification->code}", str_replace(config('app.name'), 'Cendol Satay', $mail->subject));
            $this->assertContains('Gunakan kod ini untuk menetapkan semula kata laluan anda:', $mail->introLines);
            $this->assertStringContainsString('Salam hormat,', (string) $this->inLocale('ms', fn () => $mail->render()));

            return true;
        });
    }

    public function test_signing_up_in_malay_saves_the_language_and_sends_the_code_in_malay(): void
    {
        Notification::fake();

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Ahmad', 'email' => 'ahmad@example.com', 'password' => 'nasi-lemak-2026', 'password_confirmation' => 'nasi-lemak-2026', 'accept_terms' => true,
        ], ['X-Locale' => 'ms'])
            ->assertCreated()
            ->assertJsonPath('message', 'Akaun berjaya didaftar. Kami telah menghantar kod 6 digit ke e-mel anda.');

        $this->assertSame('ms', User::where('email', 'ahmad@example.com')->first()->preferredLocale());
        Notification::assertSentOnDemand(OtpCodeNotification::class, fn (OtpCodeNotification $n) => $n->locale === 'ms');
    }

    public function test_english_reader_gets_the_english_otp_email(): void
    {
        Notification::fake();
        User::factory()->create(['email' => 'john@example.com']);

        $this->postJson('/api/v1/auth/password/forgot', ['login' => 'john@example.com'])->assertOk();

        Notification::assertSentOnDemand(OtpCodeNotification::class, function (OtpCodeNotification $notification) {
            $mail = $this->inLocale($notification->locale ?? 'en', fn () => $notification->toMail(new \stdClass));

            return $notification->locale === 'en' && in_array('Use this code to reset your password:', $mail->introLines, true);
        });
    }

    public function test_breaking_news_push_goes_out_in_each_readers_language(): void
    {
        config(['services.expo.push_enabled' => true]);
        $malay = User::factory()->create();
        $malay->profile()->update(['preferred_locale' => 'ms']);
        PushDevice::create(['token' => 'ExponentPushToken[anon]', 'platform' => 'ios']);
        PushDevice::create(['user_id' => $malay->id, 'token' => 'ExponentPushToken[ms]', 'platform' => 'android']);
        Http::fake([ExpoPush::URL => Http::response(['data' => [['status' => 'ok', 'id' => 'a']]])]);

        $title = SendPush::perLocale(fn (string $locale) => __('Breaking: :title', ['title' => $locale === 'ms' ? 'Kebakaran' : 'Fire'], $locale));
        (new SendPush('breaking_news', $title, 'Developing story. Tap to read.', ['type' => 'article', 'slug' => 'fire']))->handle(app(ExpoPush::class));

        Http::assertSent(fn ($request) => $request[0]['to'] === 'ExponentPushToken[anon]' && $request[0]['title'] === 'Breaking: Fire' && $request[0]['body'] === 'Developing story. Tap to read.');
        Http::assertSent(fn ($request) => $request[0]['to'] === 'ExponentPushToken[ms]' && $request[0]['title'] === 'Tergempar: Kebakaran' && $request[0]['body'] === 'Berita sedang berkembang. Ketik untuk baca.');
    }

    public function test_opening_hours_and_place_details_follow_the_language(): void
    {
        $this->seed(DirectorySeeder::class);
        $hours = [['day' => 1, 'opens' => '07:00', 'closes' => '15:00'], ['day' => 5, 'opens' => '18:00', 'closes' => '02:00']];
        $fridayNight = Carbon::parse('2026-11-27 23:00');
        $wednesday = Carbon::parse('2026-11-25 10:00');
        $sector = Sector::where('slug', 'food-drink')->first();
        $halal = collect($sector->fields())->firstWhere('type', 'boolean')['key'];

        // English exactly as before
        $this->assertSame('Open until 2:00 am', OpeningHours::status($hours, $fridayNight)['label']);
        $this->assertSame('Closed · opens 6:00 pm Fri', OpeningHours::status($hours, $wednesday)['label']);
        $this->assertSame('Closed · opens 6:00 pm tomorrow', OpeningHours::status($hours, Carbon::parse('2026-11-26 10:00'))['label']);
        $this->assertSame(['Monday', '7:00 am – 3:00 pm'], [OpeningHours::week($hours)[0]['name'], OpeningHours::week($hours)[0]['periods'][0]['label']]);
        $this->assertSame('Open 24 hours', OpeningHours::status([['day' => 3, 'opens' => '00:00', 'closes' => '24:00']], $wednesday)['label']);
        $this->assertSame('Yes', DetailSchema::present($sector, [$halal => true])[0]['display']);

        $this->inLocale('ms', function () use ($hours, $fridayNight, $wednesday, $sector, $halal) {
            $this->assertSame('Buka hingga 02:00', OpeningHours::status($hours, $fridayNight)['label']);
            $this->assertSame('Tutup · buka 18:00 hari Jumaat', OpeningHours::status($hours, $wednesday)['label']);
            $this->assertSame('Tutup · buka esok 18:00', OpeningHours::status($hours, Carbon::parse('2026-11-26 10:00'))['label']);
            $this->assertSame(['Isnin', '07:00 – 15:00'], [OpeningHours::week($hours)[0]['name'], OpeningHours::week($hours)[0]['periods'][0]['label']]);
            $this->assertSame('Buka 24 jam', OpeningHours::status([['day' => 3, 'opens' => '00:00', 'closes' => '24:00']], $wednesday)['label']);
            $this->assertSame('Tutup · buka 18:00', OpeningHours::status([['day' => 3, 'opens' => '18:00', 'closes' => '24:00']], $wednesday)['label']);
            $this->assertSame('Buka hingga tengah malam', OpeningHours::status([['day' => 3, 'opens' => '08:00', 'closes' => '24:00']], $wednesday)['label']);
            $this->assertSame('Tidak', DetailSchema::present($sector, [$halal => false])[0]['display']);
        });
    }

    private function inLocale(string $locale, callable $callback): mixed
    {
        $previous = app()->getLocale();
        app()->setLocale($locale);
        try {
            return $callback();
        } finally {
            app()->setLocale($previous);
        }
    }
}
