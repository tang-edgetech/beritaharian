<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Directory\PhotoSubmission;
use App\Services\Directory\PhotoSubmissionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Photos readers send for places: staff approve them onto the place page or turn them down. */
class PhotoController extends Controller
{
    private const WITH = ['business.sector', 'user', 'media', 'reviewer'];

    public function __construct(private PhotoSubmissionService $photos) {}

    /** GET /admin/directory/photos?filter[status]=pending|approved|rejected&filter[place]=&filter[q]=&sort=-created_at */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(PhotoSubmission::query()->with(self::WITH))
            ->allowedFilters(
                AllowedFilter::callback('status', fn (Builder $q, $value) => $q->whereIn('status', (array) $value)),
                AllowedFilter::callback('place', fn (Builder $q, $value) => $q->whereHas('business', fn (Builder $b) => $b->where('ulid', $value)->orWhere('slug', $value))),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('caption', 'like', "%{$value}%")
                    ->orWhereHas('business', fn (Builder $b) => $b->where('search_text', 'like', "%{$value}%"))
                    ->orWhereHas('user', fn (Builder $u) => $u->where('name', 'like', "%{$value}%")->orWhere('email', 'like', "%{$value}%")))),
            )
            ->allowedSorts('created_at', 'reviewed_at')
            ->defaultSort('created_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (PhotoSubmission $s) => Present::adminPhoto($s)),
            'meta' => [
                'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(),
                'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'waiting' => PhotoSubmission::where('status', PhotoSubmission::PENDING)->count(),
            ],
        ]);
    }

    /** POST /admin/directory/photos/{submission}/decide { action: approve|reject|withdraw, reason? } */
    public function decide(Request $request, PhotoSubmission $submission): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'reject', 'withdraw'])],
            'reason' => [Rule::requiredIf(in_array($request->input('action'), ['reject', 'withdraw'], true)), 'nullable', 'string', 'max:300'],
        ], ['reason.required' => 'Please write a short reason. The sender will see it.']);
        $user = $request->user();

        $message = match ($data['action']) {
            'approve' => tap('Approved. The photo is on the place page.', fn () => $this->photos->approve($submission, $user)),
            'reject' => tap('Turned down. The photo has been deleted.', fn () => $this->photos->reject($submission, $user, $data['reason'])),
            'withdraw' => tap('Taken off the place page.', fn () => $this->photos->withdraw($submission, $user, $data['reason'])),
        };

        return response()->json(['message' => $message, 'data' => Present::adminPhoto($submission->fresh()->load(self::WITH))]);
    }

    /** POST /admin/directory/photos/bulk { action: approve|reject, ids[], reason? } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'reject'])],
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['string'],
            'reason' => ['required_if:action,reject', 'nullable', 'string', 'max:300'],
        ], ['reason.required_if' => 'Please write a short reason. The senders will see it.']);
        $count = 0;
        $skipped = 0;
        foreach (PhotoSubmission::whereIn('ulid', $data['ids'])->where('status', PhotoSubmission::PENDING)->with('business', 'media', 'user')->get() as $submission) {
            try {
                $data['action'] === 'approve'
                    ? $this->photos->approve($submission, $request->user())
                    : $this->photos->reject($submission, $request->user(), $data['reason']);
                $count++;
            } catch (\App\Exceptions\FriendlyException) {
                $skipped++; // e.g. the place already shows the most visitor photos it can
            }
        }
        $done = $data['action'] === 'approve' ? 'approved' : 'turned down';
        $message = $count === 1 ? "1 photo {$done}." : "{$count} photos {$done}.";
        if ($skipped > 0) {
            $message .= " {$skipped} couldn't be approved because their place is full.";
        }

        return response()->json(['message' => $message]);
    }
}
