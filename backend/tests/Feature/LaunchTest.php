<?php

namespace Tests\Feature;

use App\Models\News\Article;
use App\Models\News\Category;
use App\Models\User;
use App\Services\HealthCheck;
use App\Services\LaunchCheck;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class LaunchTest extends TestCase
{
    use RefreshDatabase;

    private function story(string $slug, string $status, ?string $publishedAt): Article
    {
        return Article::forceCreate([
            'author_id' => User::factory()->create()->id,
            'category_id' => Category::where('slug', 'traffic')->value('id'),
            'title' => ['en' => "Story {$slug}"],
            'slug' => $slug,
            'status' => $status,
            'published_at' => $publishedAt,
        ]);
    }

    public function test_sitemap_lists_only_what_readers_can_see(): void
    {
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class]);
        $this->story('live-story', Article::PUBLISHED, now()->subHour()->toDateTimeString());
        $this->story('old-story', Article::PUBLISHED, now()->subDays(5)->toDateTimeString());
        $this->story('draft-story', 'draft', null);
        $this->story('future-story', Article::SCHEDULED, now()->addDay()->toDateTimeString());

        $data = $this->getJson('/api/v1/public/sitemap')->assertOk()->json('data');
        $this->assertEqualsCanonicalizing(['live-story', 'old-story'], array_column($data['articles'], 'slug'));
        $this->assertSame('traffic', $data['articles'][0]['category']);
        $this->assertContains('traffic', $data['categories']);
        $this->assertNotEmpty($data['areas']);

        // Google News only wants the last two days
        $news = $this->getJson('/api/v1/public/sitemap/news')->assertOk()->json('data');
        $this->assertSame(['live-story'], array_column($news, 'slug'));
        $this->assertSame('Story live-story', $news[0]['title']);
    }

    public function test_health_shows_details_only_with_the_token(): void
    {
        Cache::forever(HealthCheck::HEARTBEAT, now()->timestamp);

        $public = $this->getJson('/api/v1/health')->assertOk()->assertHeader('Cache-Control', 'no-store, private')->json();
        $this->assertArrayNotHasKey('checks', $public);
        $this->assertContains($public['status'], ['ok', 'warn']);

        config(['app.health_token' => 'health-secret-123']);
        $this->getJson('/api/v1/health', ['X-Health-Token' => 'wrong'])->assertJsonMissingPath('checks');
        $checks = $this->getJson('/api/v1/health', ['X-Health-Token' => 'health-secret-123'])->assertOk()->json('checks');
        $this->assertSame('ok', $checks['database']['status']);
        $this->assertSame('ok', $checks['scheduler']['status']);
        $this->assertSame('warn', $checks['backups']['status']); // no backup made yet
    }

    public function test_client_errors_are_logged_without_query_strings(): void
    {
        Log::shouldReceive('channel')->once()->with('client')->andReturnSelf();
        Log::shouldReceive('error')->once()->withArgs(fn ($message, $context) => $message === 'TypeError: x is undefined'
            && $context['source'] === 'web' && $context['path'] === '/news/traffic/a-story');

        $this->postJson('/api/v1/client-errors', [
            'source' => 'web',
            'message' => 'TypeError: x is undefined',
            'path' => '/news/traffic/a-story?email=someone@example.com',
        ])->assertNoContent();

        $this->postJson('/api/v1/client-errors', ['source' => 'elsewhere', 'message' => 'x'])->assertUnprocessable();
    }

    public function test_launch_check_fails_outside_production_and_explains_why(): void
    {
        $rows = collect(app(LaunchCheck::class)->run())->keyBy('item');

        $this->assertSame(LaunchCheck::FAIL, $rows['Production mode']['status']);
        $this->assertStringContainsString('APP_ENV=production', $rows['Production mode']['advice']);
        $this->assertSame(LaunchCheck::PASS, $rows['App key set']['status']);

        $this->artisan('app:launch-check')->assertFailed();
    }
}
