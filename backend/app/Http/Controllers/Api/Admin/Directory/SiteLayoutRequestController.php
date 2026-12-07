<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Site\SiteLayoutRequest;
use App\Services\Sites\LayoutRequests;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Admin › Websites › Custom Layouts: owners asking for a layout beyond the templates. */
class SiteLayoutRequestController extends Controller
{
    public function __construct(private LayoutRequests $requests) {}

    /** GET /admin/directory/site-requests?filter[status]=open|new,quoted|done&filter[q]=&sort=-created_at */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(SiteLayoutRequest::query()->with(['business.site', 'user', 'invoice', 'handler']))
            ->allowedFilters(
                AllowedFilter::callback('status', fn (Builder $q, $value) => $value === 'open'
                    ? $q->whereIn('status', SiteLayoutRequest::OPEN)
                    : $q->whereIn('status', array_intersect((array) $value, SiteLayoutRequest::STATUSES))),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('message', 'like', "%{$value}%")
                    ->orWhereHas('business', fn (Builder $b) => $b->where('name', 'like', "%{$value}%")->orWhere('slug', 'like', "%{$value}%")))),
            )
            ->allowedSorts('created_at', 'handled_at', 'quote_sen')
            ->defaultSort('created_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (SiteLayoutRequest $r) => LayoutRequests::present($r, true)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem()],
        ]);
    }

    public function show(SiteLayoutRequest $layoutRequest): JsonResponse
    {
        return response()->json(['data' => LayoutRequests::present($layoutRequest->load(['business.site', 'user', 'invoice', 'handler']), true)]);
    }

    /** POST /admin/directory/site-requests/{id}/quote { amount, description, note? } — issues and emails the quote invoice. */
    public function quote(Request $request, SiteLayoutRequest $layoutRequest): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1', 'max:100000'],
            'description' => ['required', 'string', 'max:200'],
            'note' => ['nullable', 'string', 'max:500'],
        ], [
            'amount.required' => 'Enter the price in ringgit.',
            'amount.min' => 'The price must be at least RM 1.',
            'description.required' => 'Describe the work, as it should read on the invoice.',
        ]);
        $this->requests->quote($layoutRequest, (float) $data['amount'], $data['description'], $data['note'] ?? null, $request->user());
        $fresh = $layoutRequest->fresh(['business.site', 'user', 'invoice', 'handler']);

        return response()->json(['message' => "Quote {$fresh->invoice?->number} sent to the owner.", 'data' => LayoutRequests::present($fresh, true)]);
    }

    /** POST /admin/directory/site-requests/{id}/done { note? } */
    public function done(Request $request, SiteLayoutRequest $layoutRequest): JsonResponse
    {
        $note = $request->validate(['note' => ['nullable', 'string', 'max:500']])['note'] ?? null;
        $this->requests->done($layoutRequest, $request->user(), $note);

        return response()->json(['message' => 'Marked as done. The website is now a custom layout.', 'data' => LayoutRequests::present($layoutRequest->fresh(['business.site', 'user', 'invoice', 'handler']), true)]);
    }

    /** POST /admin/directory/site-requests/{id}/decline { note } */
    public function decline(Request $request, SiteLayoutRequest $layoutRequest): JsonResponse
    {
        $note = $request->validate(['note' => ['required', 'string', 'max:500']], ['note.required' => 'Tell the owner why, in a sentence or two.'])['note'];
        $this->requests->decline($layoutRequest, $request->user(), $note);

        return response()->json(['message' => 'Request declined. The owner sees your note.', 'data' => LayoutRequests::present($layoutRequest->fresh(['business.site', 'user', 'invoice', 'handler']), true)]);
    }

    /** POST /admin/directory/site-requests/bulk { action: decline|delete, ids[], note? } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['decline', 'delete'])],
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['string'],
            'note' => ['required_if:action,decline', 'nullable', 'string', 'max:500'],
        ], ['note.required_if' => 'Tell the owners why, in a sentence or two.']);

        $done = 0;
        $skipped = 0;
        foreach (SiteLayoutRequest::whereIn('ulid', $data['ids'])->with(['business', 'invoice'])->get() as $layoutRequest) {
            try {
                if ($data['action'] === 'decline') {
                    $this->requests->decline($layoutRequest, $request->user(), $data['note']);
                } elseif (in_array($layoutRequest->status, [SiteLayoutRequest::NEW, SiteLayoutRequest::DONE, SiteLayoutRequest::DECLINED], true)) {
                    $layoutRequest->delete(); // quoted or paid ones keep their link to the invoice
                } else {
                    throw new FriendlyException('Has an invoice.', 'SKIP');
                }
                $done++;
            } catch (FriendlyException) {
                $skipped++;
            }
        }
        $verb = $data['action'] === 'decline' ? 'declined' : 'deleted';
        $message = ($done === 1 ? '1 request' : "{$done} requests")." {$verb}.";
        if ($skipped) {
            $message .= ' '.($skipped === 1 ? '1 was' : "{$skipped} were").' skipped because '.($data['action'] === 'decline' ? 'it was already paid or closed.' : 'it has a quote invoice.');
        }

        return response()->json(['message' => $message]);
    }
}
