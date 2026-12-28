<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\Events\Event;
use App\Models\News\Article;
use App\Models\News\Category;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;

/**
 * Everything the public site lists in its sitemap.xml and Google News sitemap.
 * Only things readers can already see are included; links are built by the site.
 */
class SitemapController extends Controller
{
    /** Google's sitemap limit is 50,000 links; stay well under it. */
    private const LIMIT = 20000;

    /** GET /public/sitemap */
    public function index(): JsonResponse
    {
        $articles = Article::live()->with('category:id,slug')
            ->latest('published_at')->limit(self::LIMIT)
            ->get(['id', 'slug', 'category_id', 'published_at', 'updated_at'])
            ->map(fn (Article $a) => [
                'slug' => $a->slug,
                'category' => $a->category?->slug,
                'updated_at' => ($a->updated_at ?? $a->published_at)?->toIso8601String(),
            ]);

        $places = Business::active()->with('sector:id,slug')
            ->latest('updated_at')->limit(self::LIMIT)
            ->get(['id', 'slug', 'sector_id', 'updated_at'])
            ->map(fn (Business $b) => ['slug' => $b->slug, 'sector' => $b->sector?->slug, 'updated_at' => $b->updated_at?->toIso8601String()]);

        $alerts = Incident::alerts()->latest('alert_published_at')->limit(self::LIMIT)
            ->get(['id', 'reference_no', 'updated_at'])
            ->map(fn (Incident $i) => ['ref' => $i->reference_no, 'updated_at' => $i->updated_at?->toIso8601String()]);

        $events = Event::visible()->latest('updated_at')->limit(self::LIMIT)
            ->get(['id', 'slug', 'updated_at'])
            ->map(fn (Event $e) => ['slug' => $e->slug, 'updated_at' => $e->updated_at?->toIso8601String()]);

        return response()->json(['data' => [
            'articles' => $articles,
            'events' => $events,
            'places' => $places,
            'alerts' => $alerts,
            'categories' => Category::where('is_active', true)->pluck('slug'),
            'sectors' => Sector::where('is_active', true)->pluck('slug'),
            'areas' => Area::pluck('slug'),
            'tags' => Tag::whereHas('articles', fn ($q) => $q->live())->pluck('slug'),
        ]]);
    }

    /** GET /public/sitemap/news: stories from the last two days, for the Google News sitemap. */
    public function news(): JsonResponse
    {
        $articles = Article::live()->with('category:id,slug')
            ->where('published_at', '>=', now()->subDays(2))
            ->latest('published_at')->limit(1000)
            ->get(['id', 'slug', 'title', 'category_id', 'published_at'])
            ->map(fn (Article $a) => [
                'slug' => $a->slug,
                'category' => $a->category?->slug,
                'title' => $a->getTranslation('title', 'en', true),
                'published_at' => $a->published_at?->toIso8601String(),
            ]);

        return response()->json(['data' => $articles]);
    }
}
