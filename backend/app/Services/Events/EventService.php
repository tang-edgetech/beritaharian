<?php

namespace App\Services\Events;

use App\Exceptions\FriendlyException;
use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Events\Event;
use App\Models\News\Article;
use App\Models\User;
use App\Services\MediaService;
use App\Support\RichText;
use App\Support\Translations;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Saving an event, from the admin (staff) or from My Business (owners, who can't publish or feature). */
class EventService
{
    public function __construct(private MediaService $media) {}

    /** Forms send everything but the cover as one JSON field, so empty values and the story's structure arrive intact. */
    public function validate(Request $request, bool $staff): array
    {
        if ($request->filled('data_json')) {
            $decoded = json_decode((string) $request->input('data_json'), true);
            $request->merge(is_array($decoded) ? $decoded : []);
        }
        $ctaKind = $request->input('cta_kind', 'link');

        $rules = [
            'title' => ['required', 'string', 'max:140'],
            'excerpt' => ['nullable', 'string', 'max:300'],
            'kind' => ['required', Rule::in(Event::KINDS)],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_all_day' => ['sometimes', 'boolean'],
            'schedule_note' => ['nullable', 'string', 'max:120'],
            'deadline_at' => ['nullable', 'date', 'before_or_equal:starts_at'],
            'venue_name' => ['nullable', 'string', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
            'latitude' => ['nullable', 'numeric', 'between:1,3', 'required_with:longitude'],
            'longitude' => ['nullable', 'numeric', 'between:101,103', 'required_with:latitude'],
            'area' => ['nullable', 'string', Rule::exists('areas', 'slug')],
            'price_type' => ['required', Rule::in(Event::PRICE_TYPES)],
            'price_text' => ['nullable', 'string', 'max:80'],
            'cta_kind' => ['required', Rule::in(Event::CTA_KINDS)],
            'cta_label' => ['required', Rule::in(Event::CTA_LABELS)],
            'cta_url' => [$ctaKind === 'link' ? 'required' : 'nullable', 'string', 'max:500', 'url:http,https'],
            'cover' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:10240', 'dimensions:min_width=800,min_height=400'],
            'remove_cover' => ['sometimes', 'boolean'],
        ];
        if ($staff) {
            $rules += [
                'body' => ['nullable', 'array'],
                'business_slug' => ['nullable', 'string', Rule::exists('businesses', 'slug')],
                'organiser_name' => ['nullable', 'string', 'max:150'],
                'cta_article' => [$ctaKind === 'article' ? 'required' : 'nullable', 'string', Rule::exists('articles', 'slug')],
                'status' => ['sometimes', Rule::in(Event::STATUSES)],
                'is_featured' => ['sometimes', 'boolean'],
                'translations.*.body' => ['nullable', 'array'],
                ...Translations::rules(['title' => 140, 'excerpt' => 300]),
            ];
        } else {
            $rules += ['body_text' => ['nullable', 'string', 'max:8000']];
        }

        return $request->validate($rules, [
            'title.required' => 'Give the event a name.',
            'kind.required' => 'Choose what kind of event it is.',
            'starts_at.required' => 'Add when it starts.',
            'ends_at.after_or_equal' => 'The end must be after the start.',
            'deadline_at.before_or_equal' => 'Sign-ups should close before the event starts.',
            'cta_url.required' => 'Add the link readers should go to: the sign-up form, ticket page or official website.',
            'cta_url.url' => 'The link must be a full web address starting with https://.',
            'cta_article.required' => 'Choose the story the button opens.',
            'cover.mimes' => 'Please use a JPG, PNG or WebP picture.',
            'cover.max' => 'The picture is over 10 MB. Please use a smaller one.',
            'cover.dimensions' => 'The cover is too small. Use a picture at least 800 × 400 pixels, wider than it is tall.',
            'latitude.between' => 'That map point is outside Melaka.',
            'longitude.between' => 'That map point is outside Melaka.',
        ]);
    }

    /** @param  Business|null  $owned  the owner's business when an owner sends it in */
    public function save(Event $event, array $data, Request $request, User $user, ?Business $owned = null): Event
    {
        return DB::transaction(function () use ($event, $data, $request, $user, $owned) {
            $event->setTranslation('title', 'en', trim($data['title']));
            $event->setTranslation('excerpt', 'en', trim((string) ($data['excerpt'] ?? '')));
            if ($owned) {
                $event->setTranslation('body', 'en', RichText::clean(RichText::fromHtml($this->paragraphs($data['body_text'] ?? '')), $this->media->baseUrl()));
            } elseif (array_key_exists('body', $data)) {
                $event->setTranslation('body', 'en', is_array($data['body']) ? RichText::clean($data['body'], $this->media->baseUrl()) : RichText::empty());
            }

            $business = $owned ?? (filled($data['business_slug'] ?? null) ? Business::where('slug', $data['business_slug'])->first() : null);
            $event->fill([
                'kind' => $data['kind'],
                'starts_at' => $data['starts_at'],
                'ends_at' => $data['ends_at'] ?? null,
                'is_all_day' => (bool) ($data['is_all_day'] ?? false),
                'schedule_note' => $data['schedule_note'] ?? null,
                'deadline_at' => $data['deadline_at'] ?? null,
                'venue_name' => $data['venue_name'] ?? null,
                'address' => $data['address'] ?? null,
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'area_id' => filled($data['area'] ?? null) ? Area::where('slug', $data['area'])->value('id') : null,
                'business_id' => $business?->id,
                'organiser_name' => $business ? null : ($data['organiser_name'] ?? null),
                'price_type' => $data['price_type'],
                'price_text' => $data['price_type'] === 'free' ? null : ($data['price_text'] ?? null),
                'cta_kind' => $data['cta_kind'],
                'cta_label' => $data['cta_label'],
                'cta_url' => $data['cta_kind'] === 'link' ? $data['cta_url'] : null,
                'cta_article_id' => $data['cta_kind'] === 'article' && ! $owned ? Article::where('slug', $data['cta_article'])->value('id') : null,
            ]);
            if ($data['cta_kind'] === 'business' && ! $business) {
                throw new FriendlyException('Choose the business that runs it, or pick another button.', 'NO_BUSINESS');
            }
            if ($data['cta_kind'] === 'article' && $owned) {
                throw new FriendlyException('Link to your own form or website, or to your business page.', 'NOT_ALLOWED');
            }

            if ($owned) {
                // anything an owner sends or changes is checked again before readers see it
                $event->status = Event::PENDING;
                $event->review_note = null;
                $event->submitted_by ??= $user->id;
            } else {
                Translations::apply($event, $data, ['title', 'excerpt']);
                foreach ((array) ($data['translations'] ?? []) as $locale => $sent) {
                    if (in_array($locale, Translations::locales(), true) && is_array($sent) && array_key_exists('body', $sent)) {
                        is_array($sent['body']) && filled(RichText::toText($sent['body']))
                            ? $event->setTranslation('body', $locale, RichText::clean($sent['body'], $this->media->baseUrl()))
                            : $event->forgetTranslation('body', $locale);
                    }
                }
                $event->is_featured = (bool) ($data['is_featured'] ?? $event->is_featured ?? false);
                if (isset($data['status']) && $data['status'] !== $event->status) {
                    $this->moveTo($event, $data['status'], $user);
                }
                $event->submitted_by ??= $user->id;
            }

            if (! $event->exists || $event->isDirty('title')) {
                $event->slug = Event::uniqueSlug($data['title'], $event->id);
            }

            $old = null;
            if ($request->hasFile('cover')) {
                $old = $event->cover;
                $event->cover_id = $this->media->storeImage($request->file('cover'), 'event', $user, ['alt' => $data['title']])->id;
            } elseif ($request->boolean('remove_cover')) {
                $old = $event->cover;
                $event->cover_id = null;
            }
            $event->save();
            $old?->delete();

            return $event;
        });
    }

    /** Changes the status and records who did it. */
    public function moveTo(Event $event, string $status, User $user, ?string $note = null): void
    {
        $event->status = $status;
        if (in_array($status, [Event::PUBLISHED, Event::REJECTED], true)) {
            $event->reviewed_by = $user->id;
        }
        if ($status === Event::PUBLISHED) {
            $event->published_at ??= now();
            $event->review_note = null;
        }
        if ($status === Event::REJECTED) {
            $event->review_note = $note;
        }
    }

    public function delete(Event $event): void
    {
        $cover = $event->cover;
        $event->delete();
        $cover?->delete();
    }

    /** Plain text with blank lines between paragraphs, as simple HTML for the story format. */
    private function paragraphs(string $text): string
    {
        $parts = preg_split('/\R{2,}/', trim($text)) ?: [];

        return collect($parts)->filter(fn ($p) => trim($p) !== '')
            ->map(fn ($p) => '<p>'.nl2br(e(trim($p)), false).'</p>')->implode('');
    }
}
