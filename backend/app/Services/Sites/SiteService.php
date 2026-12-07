<?php

namespace App\Services\Sites;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Plan;
use App\Models\Directory\Business;
use App\Models\Media;
use App\Models\Site\BusinessSite;
use App\Models\Site\SiteTemplate;
use App\Models\User;
use App\Support\SiteSections;
use Illuminate\Support\Facades\DB;

/**
 * Business websites: saving drafts, checking them against the plan, review, publishing and suspending.
 * Owners may save anything the template offers (so they can prepare before upgrading);
 * the plan limits are checked when they send it for review. Custom-layout sites skip the limits.
 */
class SiteService
{
    /** @return array{website: bool, all_templates: bool, sections: int, pages: int} */
    public function limits(?Plan $plan): array
    {
        return [
            'website' => (bool) $plan?->feature('website'),
            'all_templates' => (bool) $plan?->feature('site_all_templates'),
            'sections' => (int) $plan?->feature('site_sections'),
            'pages' => max(1, (int) $plan?->feature('site_pages')),
        ];
    }

    public function templateAllowed(SiteTemplate $template, ?Plan $plan): bool
    {
        return $template->is_active && ($template->is_starter || $plan?->feature('site_all_templates'));
    }

    /**
     * Create or update the draft.
     *
     * @param  array{template: string, color?: ?string, sections?: array}  $data  validated
     */
    public function save(Business $business, array $data, ?User $by = null, bool $staff = false): BusinessSite
    {
        $template = SiteTemplate::where('key', $data['template'])->first()
            ?? throw new FriendlyException('Please choose a template.', 'TEMPLATE_NEEDED');
        if (! $template->is_active && ! $staff) {
            throw new FriendlyException('That template isn’t offered any more. Please choose another.', 'TEMPLATE_OFF');
        }

        $site = $business->site ?? new BusinessSite(['business_id' => $business->id]);
        $color = $data['color'] ?? null;
        if (! $color || ! in_array($color, $template->colors, true)) {
            $color = in_array($site->color, $template->colors, true) ? $site->color : $template->defaultColor();
        }

        $sections = array_key_exists('sections', $data) && $data['sections'] !== null
            ? SiteSections::normalise($data['sections'], $template->sections)
            : SiteSections::normalise($site->draft['sections'] ?? SiteSections::starter($template->sections), $template->sections);
        $this->checkPhotos($business, $sections);

        $site->fill(['site_template_id' => $template->id, 'color' => $color, 'draft' => ['sections' => $sections]]);
        if (! $site->exists) {
            $site->submitted_by = $by?->id;
        }
        $site->save();

        return $site->setRelation('template', $template)->setRelation('business', $business);
    }

    /** What stops the draft from going live on the business's current plan (empty when it can). @return string[] */
    public function problems(BusinessSite $site): array
    {
        if ($site->is_custom) {
            return [];
        }
        $plan = $site->business->currentPlan();
        $limits = $this->limits($plan);
        if (! $limits['website']) {
            return [__('Your plan doesn’t include a website yet. Choose a plan with a website to publish it.')];
        }
        $problems = [];
        if (! $this->templateAllowed($site->template, $plan)) {
            $problems[] = __('The :template template needs a higher plan. Choose a starter template or upgrade.', ['template' => $site->template->getTranslation('name', app()->getLocale())]);
        }
        $usage = SiteSections::usage($site->draft['sections'] ?? []);
        if ($usage['sections'] === 0) {
            $problems[] = __('Switch on at least one section.');
        }
        if ($usage['sections'] > $limits['sections']) {
            $problems[] = __('Your plan shows up to :max sections; :count are switched on. Switch some off or upgrade.', ['max' => $limits['sections'], 'count' => $usage['sections']]);
        }
        if ($usage['pages'] > $limits['pages']) {
            $problems[] = $limits['pages'] === 1
                ? __('Your plan has a one-page website. Put every section on the Home page or upgrade.')
                : __('Your plan allows up to :max pages; the sections use :count.', ['max' => $limits['pages'], 'count' => $usage['pages']]);
        }

        return $problems;
    }

    /** The owner sends the draft for review. */
    public function submit(BusinessSite $site, User $by): BusinessSite
    {
        if ($site->status === BusinessSite::SUSPENDED) {
            throw new FriendlyException('This website is paused by our team. Please contact us to bring it back.', 'SITE_SUSPENDED');
        }
        if ($problems = $this->problems($site)) {
            throw new FriendlyException($problems[0], 'SITE_OVER_PLAN');
        }
        $site->update([
            'pending' => $this->snapshot($site),
            'review' => BusinessSite::REVIEW_PENDING,
            'review_note' => null,
            'submitted_at' => now(),
            'submitted_by' => $by->id,
        ]);

        return $site;
    }

    /** The owner takes back what they sent, to keep editing. */
    public function withdraw(BusinessSite $site): BusinessSite
    {
        if ($site->review !== BusinessSite::REVIEW_PENDING) {
            throw new FriendlyException('There is nothing waiting for review.', 'NOTHING_PENDING');
        }
        $site->update(['pending' => null, 'review' => BusinessSite::REVIEW_NONE]);

        return $site;
    }

    /** Staff publish what was sent for review (or, with $fromDraft, the current draft straight away). */
    public function approve(BusinessSite $site, User $by, bool $fromDraft = false): BusinessSite
    {
        $copy = $fromDraft ? $this->snapshot($site) : $site->pending;
        if (! $copy) {
            throw new FriendlyException('There is nothing waiting for review.', 'NOTHING_PENDING');
        }
        if ($site->status === BusinessSite::SUSPENDED) {
            throw new FriendlyException('Bring the website back first, then publish.', 'SITE_SUSPENDED');
        }
        $site->update([
            'published' => $copy,
            'pending' => null,
            'status' => BusinessSite::LIVE,
            'review' => BusinessSite::REVIEW_NONE,
            'review_note' => null,
            'reviewed_at' => now(),
            'reviewed_by' => $by->id,
            'published_at' => now(),
        ]);

        return $site;
    }

    public function reject(BusinessSite $site, User $by, string $note): BusinessSite
    {
        if ($site->review !== BusinessSite::REVIEW_PENDING) {
            throw new FriendlyException('There is nothing waiting for review.', 'NOTHING_PENDING');
        }
        $site->update(['pending' => null, 'review' => BusinessSite::REVIEW_REJECTED, 'review_note' => $note, 'reviewed_at' => now(), 'reviewed_by' => $by->id]);

        return $site;
    }

    /** Take a site offline (e.g. it breaks the rules); the owner sees the reason. */
    public function suspend(BusinessSite $site, User $by, string $note): BusinessSite
    {
        $site->update(['status' => BusinessSite::SUSPENDED, 'review_note' => $note, 'reviewed_at' => now(), 'reviewed_by' => $by->id]);

        return $site;
    }

    public function restore(BusinessSite $site, User $by): BusinessSite
    {
        if ($site->status !== BusinessSite::SUSPENDED) {
            throw new FriendlyException('This website isn’t paused.', 'NOT_SUSPENDED');
        }
        $site->update(['status' => $site->published ? BusinessSite::LIVE : BusinessSite::DRAFT, 'review_note' => null, 'reviewed_at' => now(), 'reviewed_by' => $by->id]);

        return $site;
    }

    /** The public page: words in the reader's language, photos as media, plus what comes from the listing. */
    /** The published copy as readers see it; with $draft, the owner's unpublished draft instead (for Preview). */
    public function presentPublic(BusinessSite $site, string $locale, bool $draft = false): array
    {
        $published = $draft ? $this->snapshot($site->loadMissing('template')) : $site->published;
        $media = Media::whereIn('ulid', SiteSections::imageIds($published['sections'] ?? []))->get()->keyBy('ulid')->all();

        return [
            'template' => $published['template'],
            'color' => $published['color'],
            'pages' => SiteSections::present($published['sections'] ?? [], $media, $locale),
            'published_at' => $draft ? null : $site->published_at?->toIso8601String(),
        ];
    }

    /** @return array{template: string, color: string, sections: array} */
    private function snapshot(BusinessSite $site): array
    {
        return ['template' => $site->template->key, 'color' => $site->color, 'sections' => $site->draft['sections'] ?? []];
    }

    /** Photos on the site must be the place's own (its gallery or logo). */
    private function checkPhotos(Business $business, array $sections): void
    {
        $ids = SiteSections::imageIds($sections);
        if (! $ids) {
            return;
        }
        $own = DB::table('media')->where('mediable_type', $business->getMorphClass())->where('mediable_id', $business->id)
            ->whereIn('collection', ['gallery', 'logo'])->whereIn('ulid', $ids)->count();
        if ($own !== count($ids)) {
            throw new FriendlyException('Please use photos from this place’s own photos. Add new ones on the Photos tab first.', 'PHOTO_NOT_OWN');
        }
    }
}
