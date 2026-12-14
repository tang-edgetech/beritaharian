<?php

namespace Tests\Feature;

use App\Models\Civic\Incident;
use App\Models\Civic\IncidentType;
use App\Models\News\Article;
use App\Models\Partners\ApiKey;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Partners\WebhookDelivery;
use App\Models\User;
use App\Services\Partners\FeedReader;
use App\Services\Partners\Webhooks;
use Database\Seeders\IncidentTypeSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartnerApiTest extends TestCase
{
    use RefreshDatabase;

    private const IP = '203.0.113.7';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, IncidentTypeSeeder::class]);
        config(['partners.allow_private_urls' => true]); // no DNS lookups in tests
    }

    /** @return array{0: ApiPartner, 1: string} */
    private function partner(array $scopes = ['news:read', 'alerts:read', 'places:read', 'news:write'], array $ips = ['203.0.113.0/24']): array
    {
        $partner = ApiPartner::create(['name' => 'Melaka Daily', 'slug' => 'melaka-daily', 'status' => ApiPartner::ACTIVE, 'allowed_ips' => $ips, 'scopes' => $scopes]);
        [, $plain] = ApiKey::issue($partner, 'Production server', null);

        return [$partner, $plain];
    }

    private function api(string $method, string $uri, string $key, array $data = [], string $ip = self::IP)
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip])->withHeader('Authorization', 'Bearer '.$key)->json($method, '/api/v1/partner'.$uri, $data);
    }

    private function story(array $overrides = []): array
    {
        return array_merge([
            'external_id' => 'md-1001',
            'title' => 'New ferry service to Pulau Besar starts on Monday',
            'summary' => 'Three trips a day from the Anjung Batu jetty.',
            'body' => '<p>'.str_repeat('The new ferry will run three times a day from the jetty. ', 6).'</p><script>alert(1)</script><p><a href="https://example.com/timetable">Timetable</a></p>',
            'category' => 'traffic',
            'canonical_url' => 'https://example.com/news/ferry-pulau-besar',
            'author_name' => 'Siti Reporter',
            'tags' => ['ferry', 'Pulau Besar'],
        ], $overrides);
    }

    private function article(array $overrides = []): Article
    {
        $author = User::factory()->create(['name' => 'Aisyah Writer']);
        $body = ['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => str_repeat('Banjir kilat di Bandar Hilir. ', 10)]]]]];

        return tap((new Article)->forceFill(array_merge([
            'author_id' => $author->id,
            'title' => ['en' => 'Flash flood in Bandar Hilir'],
            'excerpt' => ['en' => 'Water rose quickly.'],
            'body' => ['en' => $body],
            'slug' => 'flash-flood-in-bandar-hilir',
            'status' => Article::PUBLISHED,
            'published_at' => now()->subMinute(),
            'reading_minutes' => 1,
        ], $overrides)))->save();
    }

    public function test_keys_ips_and_scopes_are_all_checked(): void
    {
        [$partner, $key] = $this->partner(['news:read']);

        $this->withServerVariables(['REMOTE_ADDR' => self::IP])->getJson('/api/v1/partner/me')->assertUnauthorized()->assertJsonPath('code', 'INVALID_KEY');
        $this->api('GET', '/me', 'cs_aaaaaaaaaaaa_'.str_repeat('x', 40))->assertUnauthorized()->assertJsonPath('code', 'INVALID_KEY');
        $this->api('GET', '/me', $key, ip: '198.51.100.9')->assertForbidden()->assertJsonPath('code', 'IP_NOT_ALLOWED');
        $this->api('GET', '/me', $key)->assertOk()->assertJsonPath('data.partner.name', 'Melaka Daily')->assertJsonPath('data.your_ip', self::IP)
            ->assertJsonPath('data.webhook_events', ['news.published', 'news.updated', 'news.removed']);
        $this->api('GET', '/alerts', $key)->assertForbidden()->assertJsonPath('code', 'SCOPE_MISSING');

        // an empty allowlist lets nobody in
        $partner->update(['allowed_ips' => []]);
        $this->api('GET', '/me', $key)->assertForbidden()->assertJsonPath('code', 'IP_NOT_ALLOWED');

        $partner->update(['allowed_ips' => [self::IP], 'status' => ApiPartner::SUSPENDED]);
        $this->api('GET', '/me', $key)->assertForbidden()->assertJsonPath('code', 'PARTNER_SUSPENDED');

        $partner->update(['status' => ApiPartner::ACTIVE]);
        $partner->keys()->update(['revoked_at' => now()]);
        $this->api('GET', '/me', $key)->assertUnauthorized()->assertJsonPath('code', 'KEY_REVOKED');

        $this->assertDatabaseCount('api_request_logs', 8);
        $this->assertNotNull(ApiKey::first()->last_used_at);
    }

    public function test_partners_read_published_news_alerts_and_places(): void
    {
        [, $key] = $this->partner();
        $this->article();
        $this->article(['slug' => 'draft-story', 'status' => Article::DRAFT, 'published_at' => null]);

        $this->api('GET', '/news', $key)->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'flash-flood-in-bandar-hilir')
            ->assertJsonPath('data.0.author', 'Aisyah Writer')
            ->assertJsonPath('meta.total', 1);
        $full = $this->api('GET', '/news/flash-flood-in-bandar-hilir', $key)->assertOk();
        $this->assertStringContainsString('<p>Banjir kilat', $full->json('data.body_html'));
        $this->api('GET', '/news/draft-story', $key)->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
        $this->api('GET', '/news?updated_since=not-a-date', $key)->assertStatus(422);
        $this->api('GET', '/categories', $key)->assertOk()->assertJsonFragment(['slug' => 'traffic']);

        Incident::create([
            'reference_no' => 'MLK-2026-000123',
            'reporter_id' => User::factory()->create(['name' => 'Secret Reporter'])->id,
            'incident_type_id' => IncidentType::first()->id,
            'latitude' => 2.1953, 'longitude' => 102.2471, 'occurred_at' => now()->subHour(),
            'title' => 'Flood', 'description' => 'Water on the road near the shops.',
            'status' => Incident::VERIFIED, 'severity' => 'medium',
            'public_title' => ['en' => 'Flooding on Jalan Hang Jebat'], 'public_summary' => ['en' => 'Avoid the road.'],
            'alert_published_at' => now()->subMinutes(30),
        ]);
        $alerts = $this->api('GET', '/alerts', $key)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ref', 'MLK-2026-000123');
        $this->assertStringNotContainsString('Secret Reporter', $alerts->getContent());
        $this->api('GET', '/alerts/MLK-2026-000123', $key)->assertOk()->assertJsonPath('data.title', 'Flooding on Jalan Hang Jebat');
        $this->api('GET', '/places', $key)->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_a_partner_story_waits_for_an_editor_and_the_partner_hears_when_it_is_published(): void
    {
        [$partner, $key] = $this->partner();
        Http::fake(['hooks.example.com/*' => Http::response('ok', 200)]);
        $partner->webhooks()->create(['url' => 'https://hooks.example.com/cs', 'events' => ['submission.published', 'news.published'], 'secret' => 'whsec_test', 'is_active' => true]);

        $sent = $this->api('POST', '/submissions', $key, $this->story())->assertCreated()
            ->assertJsonPath('data.state', 'in_review');
        $article = Article::where('api_partner_id', $partner->id)->firstOrFail();
        $this->assertSame(Article::IN_REVIEW, $article->status);
        $this->assertSame('Partner Desk', $article->author->name);
        $this->assertSame('https://example.com/news/ferry-pulau-besar', $article->canonical_url);
        $this->assertStringNotContainsString('alert(1)', json_encode($article->body));
        $this->assertSame('media', $article->sources()->first()->kind);
        $this->assertNotNull($sent->json('data.id'));

        // sending it again while in review updates it
        $this->api('POST', '/submissions', $key, $this->story(['title' => 'Ferry to Pulau Besar starts Monday']))->assertOk();
        $this->assertSame('Ferry to Pulau Besar starts Monday', $article->fresh()->title);
        $this->assertSame(1, Article::where('api_partner_id', $partner->id)->count());

        // too short, and missing the link to the original
        $this->api('POST', '/submissions', $key, $this->story(['external_id' => 'md-2', 'body' => 'Too short.']))->assertCreated()->assertJsonPath('data.state', 'failed');
        $this->api('POST', '/submissions', $key, $this->story(['external_id' => 'md-3', 'canonical_url' => null]))->assertStatus(422);

        // partner stories are never shared on to partners as our news
        $this->api('GET', '/news', $key)->assertJsonCount(0, 'data');

        // any verifier can verify (the Partner Desk is the author), then an editor publishes
        $article->forceFill(['status' => Article::PUBLISHED, 'published_at' => now()])->save();
        Http::assertSent(fn (ClientRequest $r) => $r->hasHeader('X-CendolSatay-Event', 'submission.published'));
        Http::assertNotSent(fn (ClientRequest $r) => $r->hasHeader('X-CendolSatay-Event', 'news.published'));
        $this->api('GET', '/submissions/md-1001', $key)->assertOk()->assertJsonPath('data.state', 'published');
        $this->getJson('/api/v1/public/articles/'.$article->slug)->assertOk()
            ->assertJsonPath('data.author.name', 'Melaka Daily')->assertJsonPath('data.origin.url', 'https://example.com/news/ferry-pulau-besar');

        // once live, a new version is kept but does not change the story
        $this->api('POST', '/submissions', $key, $this->story(['title' => 'Changed after publishing']))->assertOk();
        $this->assertSame('Ferry to Pulau Besar starts Monday', $article->fresh()->title);
    }

    public function test_webhooks_are_signed_sent_once_and_switched_off_after_repeated_failures(): void
    {
        [$partner] = $this->partner();
        Http::fake(['hooks.example.com/*' => Http::response('ok', 200)]);
        $hook = $partner->webhooks()->create(['url' => 'https://hooks.example.com/cs', 'events' => ['news.published', 'news.updated', 'news.removed'], 'secret' => 'whsec_test', 'is_active' => true]);

        $article = $this->article();
        $article->forceFill(['excerpt' => ['en' => 'Water rose quickly after the storm.']])->save();
        $article->forceFill(['status' => Article::ARCHIVED])->save();

        $events = WebhookDelivery::orderBy('id')->pluck('event')->all();
        $this->assertSame(['news.published', 'news.updated', 'news.removed'], $events);
        Http::assertSent(function (ClientRequest $r) {
            $signature = 'sha256='.Webhooks::sign($r->header('X-CendolSatay-Timestamp')[0], $r->body(), 'whsec_test');

            return $r->header('X-CendolSatay-Signature')[0] === $signature;
        });

        // a scheduled story is announced when its time comes
        $scheduled = $this->article(['slug' => 'later', 'status' => Article::SCHEDULED, 'published_at' => now()->addHour()]);
        $this->assertNull($scheduled->fresh()->announced_at);
        $this->travel(2)->hours();
        $this->assertSame(1, app(Webhooks::class)->announceDue());
        $this->assertSame(0, app(Webhooks::class)->announceDue());

        $hook->forceFill(['failure_count' => 19])->save();
        $delivery = $hook->deliveries()->create(['event' => 'news.updated', 'payload' => ['x' => 1], 'status' => WebhookDelivery::PENDING]);
        app(Webhooks::class)->giveUp($delivery);
        $this->assertFalse($hook->fresh()->is_active);
    }

    public function test_feeds_are_read_into_the_review_queue(): void
    {
        [$partner] = $this->partner();
        $partner->update(['feed_url' => 'https://feeds.example.com/rss', 'feed_enabled' => true]);
        $text = str_repeat('The heritage trail reopens with new signs and lights. ', 5);
        Http::fake(['feeds.example.com/*' => Http::response(<<<XML
<?xml version="1.0"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><title>Melaka Daily</title><language>en-my</language>
<item><title>Heritage trail reopens</title><link>https://example.com/news/trail</link><guid>trail-1</guid>
<pubDate>Mon, 14 Dec 2026 08:00:00 +0800</pubDate><description>Signs and lights.</description>
<content:encoded><![CDATA[<p>{$text}</p>]]></content:encoded></item>
<item><title>No link here</title><description>Missing link.</description></item>
</channel></rss>
XML, 200, ['Content-Type' => 'application/rss+xml'])]);

        $result = app(FeedReader::class)->fetch($partner);
        $this->assertSame(['read' => 2, 'new' => 1, 'updated' => 0, 'skipped' => 1, 'error' => null], $result);
        $this->assertSame('feed', PartnerSubmission::first()->via);
        $this->assertSame(Article::IN_REVIEW, Article::where('api_partner_id', $partner->id)->first()->status);

        // reading the same feed again changes nothing
        $this->assertSame(0, app(FeedReader::class)->fetch($partner)['new']);
        $this->assertSame(1, PartnerSubmission::count());
    }

    public function test_admins_manage_partners_and_keys_are_shown_once(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $admin->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($admin, ['*']);

        $this->postJson('/api/v1/admin/partners', ['name' => 'Melaka Daily', 'allowed_ips' => ['not-an-ip'], 'scopes' => ['news:read']])->assertStatus(422);
        $id = $this->postJson('/api/v1/admin/partners', ['name' => 'Melaka Daily', 'allowed_ips' => ['203.0.113.0/24'], 'scopes' => ['news:read']])
            ->assertCreated()->json('data.id');
        $key = $this->postJson("/api/v1/admin/partners/{$id}/keys", ['name' => 'Production'])->assertCreated()->json('data.key');
        $this->assertMatchesRegularExpression('/^cs_[a-z0-9]{12}_[A-Za-z0-9]{40}$/', $key);
        $this->getJson("/api/v1/admin/partners/{$id}/keys")->assertOk()->assertJsonMissingPath('data.0.key');
        $this->assertStringNotContainsString($key, json_encode(ApiKey::first()->toArray()));

        $this->api('GET', '/news', $key)->assertOk();
        $this->getJson("/api/v1/admin/partners/{$id}/requests")->assertOk()->assertJsonPath('data.0.status', 200);
        $this->postJson("/api/v1/admin/partners/{$id}/status", ['action' => 'suspend'])->assertOk();
        $this->api('GET', '/news', $key)->assertForbidden();

        $journalist = User::factory()->create();
        $journalist->assignRole('journalist');
        Sanctum::actingAs($journalist, ['*']);
        $this->getJson('/api/v1/admin/partners')->assertForbidden();
    }

    public function test_chinese_stories_and_a_bad_update_keeps_the_good_version(): void
    {
        [$partner, $key] = $this->partner();
        $zh = str_repeat('马六甲河畔的新渡轮服务将于下周一正式启航。', 4);
        $this->api('POST', '/submissions', $key, $this->story(['external_id' => 'zh-1', 'language' => 'zh', 'body' => "<p>{$zh}</p>"]))
            ->assertCreated()->assertJsonPath('data.state', 'in_review');
        $this->assertNotEmpty(Article::where('api_partner_id', $partner->id)->first()->getTranslation('body', 'zh', false));

        $this->api('POST', '/submissions', $key, $this->story())->assertCreated();
        $this->api('POST', '/submissions', $key, $this->story(['body' => 'Too short now.']))->assertOk()
            ->assertJsonPath('data.state', 'in_review')->assertJsonPath('data.error', 'The story body is too short (fewer than 20 words) to be a news story.');
        $this->api('POST', '/submissions', $key, $this->story(['body' => 'Too short now.']))->assertOk()
            ->assertJsonPath('message', 'Received. This is the same as the version we already have, so nothing changed.');
        $this->assertSame(2, Article::where('api_partner_id', $partner->id)->count());

        // deleting a story still in review tells the partner it was not used
        Http::fake(['hooks.example.com/*' => Http::response('ok', 200)]);
        $partner->webhooks()->create(['url' => 'https://hooks.example.com/cs', 'events' => ['submission.rejected'], 'secret' => 'whsec_test', 'is_active' => true]);
        Article::where('api_partner_id', $partner->id)->first()->delete();
        Http::assertSent(fn (ClientRequest $r) => $r->hasHeader('X-CendolSatay-Event', 'submission.rejected'));
    }

    public function test_the_api_description_is_public(): void
    {
        $this->getJson('/api/v1/partner/openapi.json')->assertOk()->assertJsonPath('info.title', 'Cendol Satay Partner API');
    }
}
