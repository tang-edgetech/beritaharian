<?php

namespace Database\Seeders;

use App\Models\News\Article;
use App\Services\News\ArticleService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Short Melaka news briefs from December 2026, written in our own words from reports by other outlets.
 * Every brief names and links the original report as its source, and says so in its last line.
 * The data is in data/melaka-news.json. Safe to run again: a brief whose web address exists is skipped.
 */
class MelakaNewsSeeder extends Seeder
{
    public function run(): void
    {
        $stories = json_decode((string) file_get_contents(__DIR__.'/data/melaka-news.json'), true, flags: JSON_THROW_ON_ERROR);
        $desk = MelakaListingsSeeder::desk();
        $service = app(ArticleService::class);

        foreach ($stories as $story) {
            if (Article::withTrashed()->where('slug', Str::slug($story['title']))->exists()) {
                continue;
            }
            $outlet = $story['source']['outlet'];
            $article = $service->save(null, [
                'title' => $story['title'],
                'excerpt' => $story['excerpt'],
                'body' => $this->body($story['paragraphs'], $outlet, $story['source']['url']),
                'category' => $story['category'],
                'area' => $story['area'] ?? null,
                'tags' => ['news-brief'],
                'sources' => [['kind' => 'media', 'label' => "{$outlet}: {$story['source']['headline']}", 'url' => $story['source']['url']]],
            ], $desk);

            $published = Carbon::parse($story['published_on'], 'Asia/Kuala_Lumpur')->setTime(9, 0);
            $article->forceFill([
                'status' => Article::PUBLISHED,
                'published_at' => $published->min(now()),
                'published_by' => $desk->id,
            ])->save();
        }
    }

    private function body(array $paragraphs, string $outlet, string $url): array
    {
        $p = fn (array $content) => ['type' => 'paragraph', 'content' => $content];

        return ['type' => 'doc', 'content' => [
            ...array_map(fn (string $text) => $p([['type' => 'text', 'text' => $text]]), $paragraphs),
            $p([
                ['type' => 'text', 'text' => 'This is a short summary. Read the full report from ', 'marks' => [['type' => 'italic']]],
                ['type' => 'text', 'text' => $outlet, 'marks' => [['type' => 'italic'], ['type' => 'link', 'attrs' => ['href' => $url]]]],
                ['type' => 'text', 'text' => '.', 'marks' => [['type' => 'italic']]],
            ]),
        ]];
    }
}
