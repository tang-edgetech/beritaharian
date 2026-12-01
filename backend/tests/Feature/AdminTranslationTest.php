<?php

namespace Tests\Feature;

use App\Models\Civic\Incident;
use App\Models\News\Article;
use App\Models\User;
use Database\Seeders\IncidentTypeSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Staff write Bahasa Melayu versions of stories, names and alerts; readers get them with X-Locale: ms. */
class AdminTranslationTest extends TestCase
{
    use RefreshDatabase;

    private User $editor;

    private User $verifier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, IncidentTypeSeeder::class]);
        $this->editor = User::factory()->create(['name' => 'Mei Ling Editor']);
        $this->editor->assignRole('editor');
        $this->verifier = User::factory()->create(['name' => 'Ravi Checker']);
        $this->verifier->assignRole('verifier');
        Storage::fake('local');
        Storage::fake('media');
        Notification::fake();
    }

    private function doc(string $text): array
    {
        return ['type' => 'doc', 'content' => [
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => $text]]],
            ['type' => 'script', 'content' => [['type' => 'text', 'text' => 'bad']]],
        ]];
    }

    private function english(): string
    {
        return trim(str_repeat('Heavy rain flooded the road near the river this afternoon. ', 4));
    }

    /** A published story by the editor, written in English only. */
    private function liveStory(): string
    {
        Sanctum::actingAs($this->editor, ['*']);
        $id = $this->postJson('/api/v1/admin/news/articles', [
            'title' => 'Flash flood closes Jalan Parameswara',
            'excerpt' => 'Water rose quickly after the storm.',
            'body' => $this->doc($this->english()),
            'category' => 'traffic',
            'tags' => ['banjir'],
            'sources' => [['kind' => 'official', 'label' => 'JKR Melaka statement']],
        ])->assertCreated()->assertJsonPath('data.languages', ['en'])->json('data.id');

        $this->postJson("/api/v1/admin/news/articles/{$id}/workflow", ['action' => 'publish_breaking'])->assertOk();

        return $id;
    }

    public function test_bahasa_melayu_story_is_saved_from_its_own_tab_and_follows_the_live_story_rules(): void
    {
        $id = $this->liveStory();
        $bm = ['ms' => [
            'title' => 'Banjir kilat tutup Jalan Parameswara',
            'excerpt' => 'Air naik dengan cepat selepas ribut.',
            'body' => $this->doc('Hujan lebat menyebabkan banjir di jalan berhampiran sungai petang ini.'),
        ]];

        // a live story needs a note for Bahasa Melayu changes too
        $this->putJson("/api/v1/admin/news/articles/{$id}", ['translations' => $bm])->assertUnprocessable();

        $data = $this->putJson("/api/v1/admin/news/articles/{$id}", ['translations' => $bm, 'change_note' => 'Added the Bahasa Melayu version.'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Flash flood closes Jalan Parameswara') // English left as it was
            ->assertJsonPath('data.translations.ms.title', 'Banjir kilat tutup Jalan Parameswara')
            ->assertJsonPath('data.tags', ['banjir'])
            ->assertJsonPath('data.sources.0.label', 'JKR Melaka statement')
            ->json('data');
        $this->assertSame(['en', 'ms'], $data['languages']);
        $this->assertCount(1, $data['translations']['ms']['body']['content']); // cleaned like the English body

        // revisions keep the Bahasa Melayu text
        $revision = $this->getJson("/api/v1/admin/news/articles/{$id}/revisions")->assertOk()->json('data.0');
        $this->assertSame('Added the Bahasa Melayu version.', $revision['change_note']);
        $this->assertSame('Banjir kilat tutup Jalan Parameswara', $revision['snapshot']['translations']['ms']['title']);

        // the list shows the story has a Bahasa Melayu version, and admin search finds the BM words
        $this->getJson('/api/v1/admin/news/articles?filter[q]=Hujan lebat')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.languages', ['en', 'ms']);

        // a body without a headline is refused
        $this->putJson("/api/v1/admin/news/articles/{$id}", [
            'translations' => ['ms' => ['title' => '', 'body' => $this->doc('Teks sahaja.')]], 'change_note' => 'x',
        ])->assertUnprocessable();

        // an English save leaves the translation alone
        $this->putJson("/api/v1/admin/news/articles/{$id}", [
            'title' => 'Flash flood closes Jalan Parameswara', 'body' => $this->doc($this->english()), 'category' => 'traffic',
            'change_note' => 'Typo.',
        ])->assertOk()->assertJsonPath('data.translations.ms.title', 'Banjir kilat tutup Jalan Parameswara');

        // emptying everything removes the translation
        $this->putJson("/api/v1/admin/news/articles/{$id}", [
            'translations' => ['ms' => ['title' => '', 'excerpt' => '', 'body' => null]], 'change_note' => 'Removed the BM version.',
        ])->assertOk()->assertJsonPath('data.languages', ['en'])->assertJsonPath('data.translations.ms.title', null);
    }

    public function test_readers_get_the_story_in_bahasa_melayu_or_english(): void
    {
        $id = $this->liveStory();
        $this->putJson("/api/v1/admin/news/articles/{$id}", ['change_note' => 'BM version', 'translations' => ['ms' => [
            'title' => 'Banjir kilat tutup Jalan Parameswara',
            'body' => $this->doc('Hujan lebat menyebabkan banjir di jalan berhampiran sungai.'),
        ]]])->assertOk();
        $slug = Article::where('ulid', $id)->value('slug');

        $this->getJson("/api/v1/public/articles/{$slug}", ['X-Locale' => 'ms'])->assertOk()
            ->assertJsonPath('data.lang', 'ms')
            ->assertJsonPath('data.title', 'Banjir kilat tutup Jalan Parameswara')
            ->assertJsonPath('data.body.content.0.content.0.text', 'Hujan lebat menyebabkan banjir di jalan berhampiran sungai.');

        $this->getJson("/api/v1/public/articles/{$slug}", ['X-Locale' => 'en'])->assertOk()
            ->assertJsonPath('data.lang', 'en')
            ->assertJsonPath('data.title', 'Flash flood closes Jalan Parameswara');

        // public search finds it by its Bahasa Melayu words
        $this->getJson('/api/v1/public/articles?q=berhampiran', ['X-Locale' => 'ms'])->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_category_bahasa_melayu_name_is_saved_and_blank_keeps_the_english(): void
    {
        Sanctum::actingAs($this->editor, ['*']);
        $this->putJson('/api/v1/admin/news/categories/traffic', [
            'name' => 'Traffic', 'color' => 'satay', 'translations' => ['ms' => ['name' => 'Lalu lintas', 'description' => '']],
        ])->assertOk()
            ->assertJsonPath('data.name', 'Traffic')
            ->assertJsonPath('data.translations.ms.name', 'Lalu lintas')
            ->assertJsonPath('data.translations.ms.description', null);

        $names = collect($this->getJson('/api/v1/public/categories', ['X-Locale' => 'ms'])->assertOk()->json('data'))->pluck('name', 'slug');
        $this->assertSame('Lalu lintas', $names['traffic']);

        // left out: kept; blank: removed
        $this->putJson('/api/v1/admin/news/categories/traffic', ['name' => 'Traffic', 'color' => 'satay'])
            ->assertOk()->assertJsonPath('data.translations.ms.name', 'Lalu lintas');
        $this->putJson('/api/v1/admin/news/categories/traffic', ['name' => 'Traffic', 'color' => 'satay', 'translations' => ['ms' => ['name' => ' ']]])
            ->assertOk()->assertJsonPath('data.translations.ms.name', null);
    }

    public function test_alert_bahasa_melayu_title_is_shown_to_ms_readers(): void
    {
        $reader = User::factory()->create();
        Sanctum::actingAs($reader, ['*']);
        $ref = $this->post('/api/v1/me/reports', [
            'type' => 'flood', 'latitude' => 2.19530, 'longitude' => 102.24710, 'address' => 'Near the arch',
            'occurred_at' => now()->subHour()->toIso8601String(), 'title' => 'Road flooded',
            'description' => 'Water is knee deep in front of the shops.', 'consent' => true,
            'files' => [UploadedFile::fake()->image('flood.jpg', 800, 600)],
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.ref');

        Sanctum::actingAs($this->verifier, ['*']);
        $this->postJson("/api/v1/admin/incidents/{$ref}/action", [
            'action' => 'verify', 'publish_alert' => true,
            'public_title' => 'Flash flood on Jalan Hang Jebat',
            'public_summary' => 'Water about 40 cm deep. Use Jalan Kota.',
            'translations' => ['ms' => ['public_title' => 'Banjir kilat di Jalan Hang Jebat']],
        ])->assertOk()
            ->assertJsonPath('data.alert.title', 'Flash flood on Jalan Hang Jebat')
            ->assertJsonPath('data.alert.translations.ms.public_title', 'Banjir kilat di Jalan Hang Jebat');

        // only the title is in BM so far: the alert stays wholly English
        $this->getJson("/api/v1/public/alerts/{$ref}", ['X-Locale' => 'ms'])->assertOk()->assertJsonPath('data.title', 'Flash flood on Jalan Hang Jebat');

        $this->putJson("/api/v1/admin/incidents/{$ref}/alert", [
            'translations' => ['ms' => ['public_summary' => 'Air sedalam 40 cm. Guna Jalan Kota.']],
        ])->assertOk()->assertJsonPath('data.alert.summary', 'Water about 40 cm deep. Use Jalan Kota.');

        $this->getJson("/api/v1/public/alerts/{$ref}", ['X-Locale' => 'ms'])->assertOk()
            ->assertJsonPath('data.title', 'Banjir kilat di Jalan Hang Jebat')
            ->assertJsonPath('data.summary', 'Air sedalam 40 cm. Guna Jalan Kota.');
        $this->getJson('/api/v1/public/alerts', ['X-Locale' => 'ms'])->assertOk()->assertJsonPath('data.0.title', 'Banjir kilat di Jalan Hang Jebat');
        $this->getJson("/api/v1/public/alerts/{$ref}")->assertOk()->assertJsonPath('data.title', 'Flash flood on Jalan Hang Jebat');

        // stored as translatable JSON, English kept as the source
        $incident = Incident::where('reference_no', $ref)->first();
        $this->assertSame('Flash flood on Jalan Hang Jebat', $incident->getTranslation('public_title', 'en'));
    }

    public function test_chinese_story_is_saved_beside_the_bahasa_melayu_one_and_served_to_zh_readers(): void
    {
        $id = $this->liveStory();
        $this->putJson("/api/v1/admin/news/articles/{$id}", ['change_note' => 'BM version', 'translations' => ['ms' => [
            'title' => 'Banjir kilat tutup Jalan Parameswara',
            'body' => $this->doc('Hujan lebat menyebabkan banjir di jalan berhampiran sungai.'),
        ]]])->assertOk();

        // a Chinese body without a headline is refused, naming the language
        $this->putJson("/api/v1/admin/news/articles/{$id}", [
            'translations' => ['zh' => ['title' => '', 'body' => $this->doc('只有正文。')]], 'change_note' => 'x',
        ])->assertUnprocessable()->assertJsonPath('message', 'Please write the Chinese headline, or clear the Chinese story.');

        // the Chinese tab sends only zh: English and Bahasa Melayu are kept
        $data = $this->putJson("/api/v1/admin/news/articles/{$id}", ['change_note' => 'Added the Chinese version.', 'translations' => ['zh' => [
            'title' => '暴雨导致巴拉米斯瓦拉路关闭',
            'excerpt' => '风暴过后水位迅速上涨。',
            'body' => $this->doc('今天下午大雨导致河边道路水灾。'),
        ]]])->assertOk()
            ->assertJsonPath('data.title', 'Flash flood closes Jalan Parameswara')
            ->assertJsonPath('data.translations.ms.title', 'Banjir kilat tutup Jalan Parameswara')
            ->assertJsonPath('data.translations.zh.title', '暴雨导致巴拉米斯瓦拉路关闭')
            ->json('data');
        $this->assertSame(['en', 'ms', 'zh'], $data['languages']);

        $revision = $this->getJson("/api/v1/admin/news/articles/{$id}/revisions")->assertOk()->json('data.0');
        $this->assertSame('暴雨导致巴拉米斯瓦拉路关闭', $revision['snapshot']['translations']['zh']['title']);
        $this->assertSame('Banjir kilat tutup Jalan Parameswara', $revision['snapshot']['translations']['ms']['title']);

        $this->getJson('/api/v1/admin/news/articles?filter[q]=河边道路')->assertOk()->assertJsonCount(1, 'data');

        $slug = Article::where('ulid', $id)->value('slug');
        $this->getJson("/api/v1/public/articles/{$slug}", ['X-Locale' => 'zh'])->assertOk()
            ->assertJsonPath('data.lang', 'zh')
            ->assertJsonPath('data.title', '暴雨导致巴拉米斯瓦拉路关闭')
            ->assertJsonPath('data.body.content.0.content.0.text', '今天下午大雨导致河边道路水灾。');
        $this->getJson("/api/v1/public/articles/{$slug}", ['X-Locale' => 'ms'])->assertOk()->assertJsonPath('data.lang', 'ms');

        // emptying the Chinese removes only the Chinese
        $this->putJson("/api/v1/admin/news/articles/{$id}", [
            'translations' => ['zh' => ['title' => '', 'excerpt' => '', 'body' => null]], 'change_note' => 'Removed the Chinese version.',
        ])->assertOk()->assertJsonPath('data.languages', ['en', 'ms'])->assertJsonPath('data.translations.zh.title', null);
    }

    public function test_category_chinese_name_is_saved_beside_the_bahasa_melayu_one(): void
    {
        Sanctum::actingAs($this->editor, ['*']);
        $this->putJson('/api/v1/admin/news/categories/traffic', [
            'name' => 'Traffic', 'color' => 'satay', 'translations' => ['ms' => ['name' => 'Lalu lintas'], 'zh' => ['name' => '交通']],
        ])->assertOk()
            ->assertJsonPath('data.translations.ms.name', 'Lalu lintas')
            ->assertJsonPath('data.translations.zh.name', '交通');

        $names = collect($this->getJson('/api/v1/public/categories', ['X-Locale' => 'zh'])->assertOk()->json('data'))->pluck('name', 'slug');
        $this->assertSame('交通', $names['traffic']);

        // a language left out is kept; blank removes only that language
        $this->putJson('/api/v1/admin/news/categories/traffic', ['name' => 'Traffic', 'color' => 'satay', 'translations' => ['ms' => ['name' => '']]])
            ->assertOk()->assertJsonPath('data.translations.ms.name', null)->assertJsonPath('data.translations.zh.name', '交通');
    }

    public function test_alert_chinese_title_is_shown_to_zh_readers_once_the_summary_is_written(): void
    {
        $reader = User::factory()->create();
        Sanctum::actingAs($reader, ['*']);
        $ref = $this->post('/api/v1/me/reports', [
            'type' => 'flood', 'latitude' => 2.19530, 'longitude' => 102.24710, 'address' => 'Near the arch',
            'occurred_at' => now()->subHour()->toIso8601String(), 'title' => 'Road flooded',
            'description' => 'Water is knee deep in front of the shops.', 'consent' => true,
            'files' => [UploadedFile::fake()->image('flood.jpg', 800, 600)],
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.ref');

        Sanctum::actingAs($this->verifier, ['*']);
        $this->postJson("/api/v1/admin/incidents/{$ref}/action", [
            'action' => 'verify', 'publish_alert' => true,
            'public_title' => 'Flash flood on Jalan Hang Jebat',
            'public_summary' => 'Water about 40 cm deep. Use Jalan Kota.',
            'translations' => ['zh' => ['public_title' => '汉惹苏巴路发生闪电水灾']],
        ])->assertOk()->assertJsonPath('data.alert.translations.zh.public_title', '汉惹苏巴路发生闪电水灾');

        $this->getJson("/api/v1/public/alerts/{$ref}", ['X-Locale' => 'zh'])->assertOk()->assertJsonPath('data.title', 'Flash flood on Jalan Hang Jebat');

        $this->putJson("/api/v1/admin/incidents/{$ref}/alert", [
            'translations' => ['zh' => ['public_summary' => '水深约40厘米，请改用哥打路。']],
        ])->assertOk();

        $this->getJson("/api/v1/public/alerts/{$ref}", ['X-Locale' => 'zh'])->assertOk()
            ->assertJsonPath('data.title', '汉惹苏巴路发生闪电水灾')
            ->assertJsonPath('data.summary', '水深约40厘米，请改用哥打路。');
        $this->getJson("/api/v1/public/alerts/{$ref}", ['X-Locale' => 'ms'])->assertOk()->assertJsonPath('data.title', 'Flash flood on Jalan Hang Jebat');
    }
}
