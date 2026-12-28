<?php

namespace Tests\Feature;

use App\Models\Directory\Business;
use App\Models\Events\Event;
use App\Models\User;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    private User $editor;

    private User $owner;

    private Business $business;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class]);
        Storage::fake('media');
        $this->editor = User::factory()->create(['name' => 'Editor Ema']);
        $this->editor->assignRole('editor');
        $this->editor->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        $this->owner = User::factory()->create(['name' => 'Owner Ong']);

        $boss = User::factory()->create();
        $boss->assignRole('admin');
        $boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($boss, ['*']);
        $id = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink',
            'name' => 'Kedai Kopi Ujian',
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471, 'hours' => []]],
        ])->assertCreated()->json('data.id');
        $this->business = Business::where('ulid', $id)->first();
        $this->business->members()->attach($this->owner->id, ['role' => 'owner']);
    }

    private function fields(array $over = []): array
    {
        return [...[
            'title' => 'Jonker Walk Coffee Fest',
            'excerpt' => 'Thirty roasters, latte art battles and live music.',
            'kind' => 'food',
            'starts_at' => now()->addDays(10)->setTime(10, 0)->toIso8601String(),
            'ends_at' => now()->addDays(10)->setTime(22, 0)->toIso8601String(),
            'venue_name' => 'Jonker Street',
            'area' => 'jonker-street',
            'price_type' => 'paid',
            'price_text' => 'RM15',
            'cta_kind' => 'link',
            'cta_label' => 'tickets',
            'cta_url' => 'https://tickets.example.com/coffee-fest',
        ], ...$over];
    }

    public function test_editors_publish_events_that_readers_find_and_follow_to_the_organiser(): void
    {
        Sanctum::actingAs($this->editor, ['*']);
        $body = ['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Bring a cup.']]]]];
        $id = $this->post('/api/v1/admin/events', [
            'data_json' => json_encode($this->fields(['body' => $body, 'status' => 'published', 'is_featured' => true, 'business_slug' => $this->business->slug])),
            'cover' => UploadedFile::fake()->image('cover.jpg', 1600, 900),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('message', 'Event published.')->json('data.id');

        // a link button needs a real web address
        $this->post('/api/v1/admin/events', ['data_json' => json_encode($this->fields(['cta_url' => 'not a link']))], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('cta_url');

        $event = Event::where('ulid', $id)->first();
        $this->assertSame(Event::PUBLISHED, $event->status);
        $this->assertNotNull($event->published_at);

        $list = $this->getJson('/api/v1/public/events')->assertOk();
        $list->assertJsonPath('data.0.slug', 'jonker-walk-coffee-fest')->assertJsonPath('data.0.organiser.business_slug', $this->business->slug);
        $this->getJson('/api/v1/public/events/front')->assertOk()->assertJsonPath('data.featured.0.slug', 'jonker-walk-coffee-fest')->assertJsonPath('data.kinds.0.kind', 'food');
        $this->getJson('/api/v1/public/events?kind=music')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/public/events?when=past')->assertOk()->assertJsonCount(0, 'data');

        $this->getJson('/api/v1/public/events/jonker-walk-coffee-fest')->assertOk()
            ->assertJsonPath('data.cta.url', 'https://tickets.example.com/coffee-fest')
            ->assertJsonPath('data.cta.label', 'tickets')
            ->assertJsonPath('data.body.content.0.content.0.text', 'Bring a cup.');
        $this->getJson("/api/v1/public/businesses/{$this->business->slug}")->assertOk()->assertJsonPath('data.events.0.slug', 'jonker-walk-coffee-fest');

        $this->postJson("/api/v1/public/events/{$id}/click")->assertOk();
        $this->postJson("/api/v1/public/events/{$id}/view")->assertOk();
        $this->assertSame([1, 1], [$event->fresh()->cta_clicks, $event->fresh()->views]);

        // the button can open the business page on Cendol Satay instead
        $this->post("/api/v1/admin/events/{$id}", ['data_json' => json_encode($this->fields(['cta_kind' => 'business', 'cta_label' => 'info', 'cta_url' => null, 'business_slug' => $this->business->slug]))], ['Accept' => 'application/json'])->assertOk();
        $this->getJson('/api/v1/public/events/jonker-walk-coffee-fest')->assertJsonPath('data.cta.business_slug', $this->business->slug);

        // once it is over it moves to past events and loses its button
        $event->fresh()->update(['starts_at' => now()->subDays(3), 'ends_at' => now()->subDays(2)]);
        $this->getJson('/api/v1/public/events')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/public/events?when=past')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/public/events/jonker-walk-coffee-fest')->assertJsonPath('data.cta', null)->assertJsonPath('data.is_over', true);

        $this->postJson('/api/v1/admin/events/bulk', ['action' => 'draft', 'ids' => [$id]])->assertOk();
        $this->getJson('/api/v1/public/events/jonker-walk-coffee-fest')->assertNotFound();
    }

    public function test_businesses_send_events_in_and_an_editor_checks_them_first(): void
    {
        Sanctum::actingAs($this->owner, ['*']);
        $base = "/api/v1/me/businesses/{$this->business->ulid}/events";
        $id = $this->post($base, ['data_json' => json_encode($this->fields(['body_text' => "First paragraph.\n\nSecond <b>bold</b> one.", 'status' => 'published', 'is_featured' => true]))], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.status', 'pending')->json('data.id');
        $event = Event::where('ulid', $id)->first();
        $this->assertFalse($event->is_featured);
        $this->assertSame($this->business->id, $event->business_id);
        $this->assertCount(2, $event->getTranslation('body', 'en')['content']);
        $this->assertStringContainsString('<b>', $event->getTranslation('body', 'en')['content'][1]['content'][0]['text']);
        $this->getJson('/api/v1/public/events')->assertJsonCount(0, 'data');

        // someone who doesn't run the business can't see or add its events
        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->getJson($base)->assertForbidden();

        Sanctum::actingAs($this->editor, ['*']);
        $this->getJson('/api/v1/admin/events?filter[status]=pending')->assertOk()->assertJsonPath('meta.pending', 1)->assertJsonPath('data.0.submitted_by.is_staff', false);
        $this->postJson("/api/v1/admin/events/{$id}/review", ['decision' => 'reject'])->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->postJson("/api/v1/admin/events/{$id}/review", ['decision' => 'reject', 'note' => 'Please add the ticket price.'])->assertOk();

        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson("{$base}/{$id}")->assertOk()->assertJsonPath('data.status', 'rejected')->assertJsonPath('data.review_note', 'Please add the ticket price.')
            ->assertJsonPath('data.body_text', "First paragraph.\n\nSecond <b>bold</b> one.");
        $this->post("{$base}/{$id}", ['data_json' => json_encode($this->fields(['body_text' => 'Fixed.']))], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.status', 'pending');

        Sanctum::actingAs($this->editor, ['*']);
        $this->postJson("/api/v1/admin/events/{$id}/review", ['decision' => 'publish'])->assertOk();
        $this->getJson('/api/v1/public/events')->assertJsonCount(1, 'data');

        // a change to a live event hides it again until it is checked
        Sanctum::actingAs($this->owner, ['*']);
        $this->post("{$base}/{$id}", ['data_json' => json_encode($this->fields(['title' => 'Jonker Walk Coffee Fest 2027']))], ['Accept' => 'application/json'])->assertOk();
        $this->getJson('/api/v1/public/events')->assertJsonCount(0, 'data');
        $this->deleteJson("{$base}/{$id}")->assertOk();
        $this->assertNull(Event::where('ulid', $id)->first());
    }
}
