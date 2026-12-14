<?php

namespace App\Services\Partners;

use App\Exceptions\FriendlyException;
use App\Models\Area;
use App\Models\News\Article;
use App\Models\News\Category;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Tag;
use App\Models\User;
use App\Services\MediaService;
use App\Support\RichText;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

/**
 * Stories from partners. Whether pushed to the API or read from their feed, each one becomes a story in the
 * newsroom's review queue ("in review"), credited to the partner with a link to the original. Nothing goes live
 * until an editor verifies and publishes it through the normal steps.
 *
 * Sending the same external_id again updates the story while it is still with the newsroom; once it is live,
 * archived or deleted, later versions are recorded but do not change it.
 */
class PartnerNews
{
    public const LANGUAGES = ['en', 'ms', 'zh'];

    public function __construct(private MediaService $media, private SafeHttp $http) {}

    /** Rules for a story a partner sends (also used to check feed items). */
    public static function rules(): array
    {
        return [
            'external_id' => ['required', 'string', 'max:190'],
            'title' => ['required', 'string', 'max:200'],
            'summary' => ['nullable', 'string', 'max:500'],
            'body' => ['required', 'string', 'max:200000'],
            'language' => ['nullable', 'in:'.implode(',', self::LANGUAGES)],
            'category' => ['nullable', 'string', 'max:80'],
            'area' => ['nullable', 'string', 'max:80'],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:50'],
            'canonical_url' => ['required', 'url:http,https', 'max:500'],
            'author_name' => ['nullable', 'string', 'max:120'],
            'published_at' => ['nullable', 'date'],
            'image_url' => ['nullable', 'url:http,https', 'max:500'],
            'image_alt' => ['nullable', 'string', 'max:200'],
            'image_credit' => ['nullable', 'string', 'max:120'],
        ];
    }

    /** Takes in one story. Returns [submission, whether it was new, whether anything changed]. */
    public function receive(ApiPartner $partner, array $data, string $via): array
    {
        $submission = PartnerSubmission::where('api_partner_id', $partner->id)->where('external_id', $data['external_id'])->first();
        $isNew = ! $submission;
        // the same story read again from an hourly feed check: nothing to do
        if ($submission && $submission->status === PartnerSubmission::ACCEPTED && $submission->payload == $data) {
            return [$submission->load('article'), false, false];
        }
        $submission ??= new PartnerSubmission(['api_partner_id' => $partner->id, 'external_id' => $data['external_id'], 'versions' => 0]);
        $submission->fill([
            'via' => $via,
            'title' => Str::limit($data['title'], 250, ''),
            'canonical_url' => $data['canonical_url'] ?? null,
            'payload' => $data,
        ]);
        $submission->versions = ($submission->versions ?? 0) + 1;

        $article = $submission->article_id ? Article::withTrashed()->find($submission->article_id) : null;
        if ($article && ($article->trashed() || $article->isLive() || $article->status === Article::ARCHIVED)) {
            // already decided by the newsroom: keep the new version for reference only
            $submission->save();

            return [$submission->fresh('article'), $isNew, true];
        }

        try {
            $article = $this->writeArticle($partner, $data, $article);
            $submission->forceFill(['status' => PartnerSubmission::ACCEPTED, 'article_id' => $article->id, 'error' => null])->save();
        } catch (FriendlyException $e) {
            // an earlier version still with the newsroom stays there; only this version is refused
            $submission->forceFill(['status' => $article ? PartnerSubmission::ACCEPTED : PartnerSubmission::FAILED, 'error' => $e->getMessage()])->save();
        }

        return [$submission->fresh('article'), $isNew, true];
    }

    private function writeArticle(ApiPartner $partner, array $data, ?Article $article): Article
    {
        $body = RichText::clean(RichText::fromHtml($data['body']), $this->media->baseUrl());
        $text = RichText::toText($body);
        $language = $data['language'] ?? 'en';
        // Chinese has no spaces between words: count characters instead (about 60 characters for 20 words)
        $tooShort = $language === 'zh' ? mb_strlen((string) preg_replace('/\s+/u', '', $text)) < 60 : RichText::wordCount($text) < 20;
        if ($tooShort) {
            throw new FriendlyException('The story body is too short (fewer than 20 words) to be a news story.', 'BODY_TOO_SHORT');
        }
        $title = trim($data['title']);
        $summary = trim((string) ($data['summary'] ?? '')) ?: Str::limit($text, 280);
        $desk = self::desk();

        return DB::transaction(function () use ($partner, $data, $article, $body, $text, $language, $title, $summary, $desk) {
            $article ??= new Article(['author_id' => $desk->id]);
            $isNew = ! $article->exists;

            // the main (English) slot always holds the text so editors see it; a Malay or Chinese story also fills
            // its own language, and the editor writes or checks the English
            foreach (array_unique(['en', $language]) as $locale) {
                $article->setTranslation('title', $locale, $title);
                $article->setTranslation('excerpt', $locale, $summary);
                $article->setTranslation('body', $locale, $body);
            }
            $article->category_id = ($data['category'] ?? null ? Category::where('slug', $data['category'])->value('id') : null) ?? $partner->default_category_id;
            $article->area_id = ($data['area'] ?? null) ? Area::where('slug', $data['area'])->value('id') : null;
            $article->reading_minutes = max(1, (int) ceil(RichText::wordCount($text) / 200));
            $article->search_text = Str::limit($title.' '.$summary.' '.$text, 60000, '');
            $article->api_partner_id = $partner->id;
            $article->canonical_url = $data['canonical_url'];
            if ($isNew) {
                $article->slug = $this->uniqueSlug($title);
                $article->status = Article::IN_REVIEW;
            }
            $languageNote = $language === 'en' ? '' : ' Sent in '.['ms' => 'Bahasa Melayu', 'zh' => 'Chinese'][$language].'; please write or check the English.';
            $article->review_note = "From partner {$partner->name} ({$this->viaLabel($data)}). Check the facts and the credit before publishing.{$languageNote}";
            $article->save();

            $article->tags()->sync(Tag::idsFor($data['tags'] ?? []));
            $article->sources()->delete();
            $article->sources()->create([
                'kind' => 'media',
                'label' => $partner->creditName().(! empty($data['author_name']) ? ' ('.$data['author_name'].')' : ''),
                'url' => $data['canonical_url'],
                'position' => 0,
            ]);
            $this->attachCover($article, $data);

            return $article;
        });
    }

    private function viaLabel(array $data): string
    {
        return ! empty($data['published_at']) ? 'first published '.date('j M Y, g:i a', strtotime((string) $data['published_at'])) : 'received '.now()->format('j M Y, g:i a');
    }

    /** Downloads the partner's picture (public addresses only) and keeps it as the story's cover. */
    private function attachCover(Article $article, array $data): void
    {
        $url = $data['image_url'] ?? null;
        $current = $article->cover;
        if (! $url || ($current && ($current->meta['source_url'] ?? null) === $url)) {
            return;
        }
        try {
            $response = $this->http->get($url, (int) config('partners.max_image_bytes'));
            if (! $response->successful() || ! str_starts_with((string) $response->header('Content-Type'), 'image/')) {
                return;
            }
            $path = tempnam(sys_get_temp_dir(), 'partner-img');
            file_put_contents($path, $response->body());
            $media = $this->media->storeImage(new UploadedFile($path, 'cover', null, null, true), 'cover', null, [
                'alt' => $data['image_alt'] ?? $data['title'],
                'credit' => $data['image_credit'] ?? $article->partner?->creditName(),
                'source_url' => $url,
            ]);
            @unlink($path);
        } catch (Throwable $e) {
            // a missing picture never stops the story; the editor can add one
            report($e);

            return;
        }
        $current?->delete();
        $media->forceFill(['mediable_type' => $article->getMorphClass(), 'mediable_id' => $article->id, 'collection' => 'cover'])->save();
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug(Str::limit($title, 90, '')) ?: 'story';
        $slug = $base;
        $n = 2;
        while (Article::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$n}";
            $n++;
        }

        return $slug;
    }

    /** The account partner stories are filed under. It can never sign in, so anyone on staff can verify them. */
    public static function desk(): User
    {
        return User::firstOrCreate(
            ['email' => 'partner-desk@system.cendolsatay.invalid'],
            ['name' => 'Partner Desk', 'username' => 'partner-desk', 'password' => Str::random(64), 'status' => User::STATUS_SUSPENDED],
        );
    }
}
