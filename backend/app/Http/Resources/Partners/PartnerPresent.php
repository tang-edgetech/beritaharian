<?php

namespace App\Http\Resources\Partners;

use App\Http\Resources\Civic\IncidentPresent;
use App\Http\Resources\Directory\Present;
use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\Directory\BusinessLocation;
use App\Models\Media;
use App\Models\News\Article;
use App\Models\News\ArticleSource;
use App\Models\Partners\ApiKey;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Partners\PartnerWebhook;
use App\Models\Partners\WebhookDelivery;
use App\Support\RichText;
use Illuminate\Support\Carbon;

/**
 * Shapes for the partner API (version 1). These are a contract with other companies: add fields freely,
 * but never rename or remove one without a new version. Documented in docs/api/partner-api.md.
 */
final class PartnerPresent
{
    // ---- what partners read ---------------------------------------------------------------------

    public static function article(Article $a, ?string $wanted = null, bool $full = false): array
    {
        $lang = $a->contentLanguage($wanted);
        $locale = in_array($wanted, ['en', 'ms', 'zh'], true) ? $wanted : 'en';
        $data = [
            'id' => $a->ulid,
            'slug' => $a->slug,
            'url' => self::webUrl($locale, '/news/'.($a->category?->slug ?? 'local').'/'.$a->slug),
            'language' => $lang,
            'languages' => $a->availableLanguages(),
            'title' => $a->getTranslation('title', $lang),
            'summary' => $a->getTranslation('excerpt', $lang, false) ?: null,
            'label' => $a->truth_label,
            'is_breaking' => (bool) $a->is_breaking,
            'is_promotion' => (bool) $a->is_promotion,
            'category' => $a->category ? ['slug' => $a->category->slug, 'name' => $a->category->getTranslation('name', $locale)] : null,
            'area' => $a->area ? ['slug' => $a->area->slug, 'name' => $a->area->getTranslation('name', $locale)] : null,
            'author' => $a->author?->name ?? 'Cendol Satay',
            'cover' => self::picture($a->cover),
            'reading_minutes' => $a->reading_minutes,
            'published_at' => $a->published_at?->toIso8601String(),
            'updated_at' => $a->updated_at?->toIso8601String(),
            'corrected_at' => $a->corrected_at?->toIso8601String(),
            'credit' => 'Cendol Satay',
        ];
        if ($full) {
            $body = $a->getTranslation('body', $lang, false) ?: null;
            $data += [
                'body_html' => RichText::toHtml($body),
                'body_text' => RichText::toText($body),
                'tags' => $a->tags->pluck('name')->values()->all(),
                'sources' => $a->sources->map(fn (ArticleSource $s) => ['kind' => $s->kind, 'label' => $s->label, 'url' => $s->url])->all(),
                'corrections' => $a->corrections->map(fn ($c) => ['note' => $c->change_note, 'at' => $c->created_at?->toIso8601String()])->all(),
            ];
        }

        return $data;
    }

    public static function alert(Incident $i, bool $full = false): array
    {
        $data = IncidentPresent::alert($i);
        unset($data['distance_m']);
        $data['cover'] = self::picture($i->publicPhotos->first());
        $data['url'] = self::webUrl('en', '/alerts/'.$i->reference_no);
        if ($full) {
            // the whole summary, and every blurred photo staff added (the reporter's name is not shared)
            $data['summary'] = IncidentPresent::alertDetail($i)['summary'] ?? $data['summary'];
            $data['photos'] = $i->publicPhotos->map(fn (Media $m) => self::picture($m))->all();
        }

        return $data;
    }

    public static function place(Business $b, bool $full = false): array
    {
        $locale = app()->getLocale();
        $contacts = $b->contacts ?? [];
        if (! $b->officialWebsite()) {
            unset($contacts['website']);
        }
        $primary = $b->locations->first();
        $data = [
            'id' => $b->ulid,
            'slug' => $b->slug,
            'url' => self::webUrl($locale, '/places/'.($b->sector?->slug ?? 'place').'/'.$b->slug),
            'name' => $b->displayName(),
            'category' => Present::sectorRef($b->sector),
            'area' => $primary?->area ? ['slug' => $primary->area->slug, 'name' => $primary->area->getTranslation('name', $locale)] : null,
            'address' => $primary?->address,
            'latitude' => $primary?->latitude,
            'longitude' => $primary?->longitude,
            'rating' => $b->rating_count ? round($b->rating_avg, 1) : null,
            'review_count' => $b->rating_count,
            'logo' => self::picture($b->logo),
            'updated_at' => $b->updated_at?->toIso8601String(),
        ];
        if ($full) {
            $data += [
                'description' => $b->getTranslation('description', $locale) ?: null,
                'details' => Present::detail($b)['details'],
                'contacts' => (object) $contacts,
                'official_website' => $b->officialWebsite(),
                'photos' => $b->photos->map(fn (Media $m) => self::picture($m))->all(),
                'branches' => $b->locations->map(fn (BusinessLocation $l) => Present::location($l))->all(),
            ];
        }

        return $data;
    }

    /** A picture in its three sizes, with the words that go with it. */
    public static function picture(?Media $m): ?array
    {
        if (! $m) {
            return null;
        }
        $p = $m->toPublic();

        return [
            'thumb' => $p['thumb'] ?? null,
            'card' => $p['card'] ?? null,
            'large' => $p['large'] ?? null,
            'alt' => $p['alt'] ?? null,
            'caption' => $p['caption'] ?? null,
            'credit' => $p['credit'] ?? null,
        ];
    }

    public static function submission(PartnerSubmission $s): array
    {
        $article = $s->article;

        return [
            'id' => $s->ulid,
            'external_id' => $s->external_id,
            'via' => $s->via,
            'state' => $s->state(),
            'title' => $s->title,
            'versions' => $s->versions,
            'error' => $s->error,
            'article' => $article && $article->isLive() ? ['id' => $article->ulid, 'url' => self::webUrl('en', '/news/'.($article->category?->slug ?? 'local').'/'.$article->slug)] : null,
            'received_at' => $s->created_at?->toIso8601String(),
            'updated_at' => $s->updated_at?->toIso8601String(),
        ];
    }

    public static function webUrl(string $locale, string $path): string
    {
        $base = rtrim((string) config('services.web.url'), '/');

        return $base.($locale === 'en' ? '' : '/'.$locale).$path;
    }

    // ---- what staff see in the admin ------------------------------------------------------------

    public static function adminPartner(ApiPartner $p, bool $full = false): array
    {
        $data = [
            'id' => $p->ulid,
            'name' => $p->name,
            'slug' => $p->slug,
            'website' => $p->website,
            'status' => $p->status,
            'scopes' => $p->scopes ?? [],
            'allowed_ips' => $p->allowed_ips ?? [],
            'feed_url' => $p->feed_url,
            'feed_enabled' => $p->feed_enabled,
            'feed_checked_at' => $p->feed_checked_at?->toIso8601String(),
            'feed_error' => $p->feed_error,
            'active_keys' => $p->keys_count ?? $p->keys()->whereNull('revoked_at')->count(),
            'last_call_at' => $p->last_call_at ? Carbon::parse($p->last_call_at)->toIso8601String() : null,
            'created_at' => $p->created_at?->toIso8601String(),
            'updated_at' => $p->updated_at?->toIso8601String(),
        ];
        if ($full) {
            $data += [
                'contact_name' => $p->contact_name,
                'contact_email' => $p->contact_email,
                'credit' => $p->credit,
                'default_category' => $p->defaultCategory?->slug,
                'notes' => $p->notes,
                'created_by' => $p->creator ? ['id' => $p->creator->id, 'name' => $p->creator->name] : null,
            ];
        }

        return $data;
    }

    public static function adminKey(ApiKey $k): array
    {
        return [
            'id' => $k->ulid,
            'name' => $k->name,
            'hint' => $k->hint(),
            'state' => $k->state(),
            'last_used_at' => $k->last_used_at?->toIso8601String(),
            'last_used_ip' => $k->last_used_ip,
            'expires_at' => $k->expires_at?->toIso8601String(),
            'revoked_at' => $k->revoked_at?->toIso8601String(),
            'created_by' => $k->creator?->name,
            'created_at' => $k->created_at?->toIso8601String(),
        ];
    }

    public static function adminWebhook(PartnerWebhook $w): array
    {
        return [
            'id' => $w->ulid,
            'url' => $w->url,
            'events' => $w->events ?? [],
            'is_active' => $w->is_active,
            'failure_count' => $w->failure_count,
            'last_success_at' => $w->last_success_at?->toIso8601String(),
            'last_failure_at' => $w->last_failure_at?->toIso8601String(),
            'created_at' => $w->created_at?->toIso8601String(),
        ];
    }

    public static function adminDelivery(WebhookDelivery $d): array
    {
        return [
            'id' => $d->ulid,
            'event' => $d->event,
            'status' => $d->status,
            'attempts' => $d->attempts,
            'response_status' => $d->response_status,
            'error' => $d->error,
            'url' => $d->webhook?->url,
            'delivered_at' => $d->delivered_at?->toIso8601String(),
            'created_at' => $d->created_at?->toIso8601String(),
        ];
    }

    public static function adminSubmission(PartnerSubmission $s): array
    {
        $article = $s->article;

        return [
            'id' => $s->ulid,
            'external_id' => $s->external_id,
            'via' => $s->via,
            'state' => $s->state(),
            'title' => $s->title,
            'canonical_url' => $s->canonical_url,
            'versions' => $s->versions,
            'error' => $s->error,
            'partner' => $s->partner ? ['id' => $s->partner->ulid, 'name' => $s->partner->name] : null,
            'article' => $article ? ['id' => $article->ulid, 'status' => $article->status, 'title' => $article->getTranslation('title', 'en', false)] : null,
            'created_at' => $s->created_at?->toIso8601String(),
            'updated_at' => $s->updated_at?->toIso8601String(),
        ];
    }
}
