<?php

namespace App\Http\Controllers\Api\Admin\Partners;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Middleware\AdminIpAllowlist;
use App\Http\Resources\Partners\PartnerPresent;
use App\Models\News\Category;
use App\Models\Partners\ApiKey;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Partners\PartnerWebhook;
use App\Models\Partners\WebhookDelivery;
use App\Services\Partners\FeedReader;
use App\Services\Partners\SafeHttp;
use App\Services\Partners\Webhooks;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Admin › Partners: who may use the partner API, from where, with which keys, and what they sent us. */
class PartnerController extends Controller
{
    // ---- partners ---------------------------------------------------------------------------------

    /** GET /admin/partners?filter[q]=&filter[status]=&sort= */
    public function index(Request $request): JsonResponse
    {
        $query = ApiPartner::query()
            ->withCount(['keys' => fn (Builder $q) => $q->whereNull('revoked_at')])
            ->addSelect(['last_call_at' => DB::table('api_request_logs')->selectRaw('MAX(created_at)')->whereColumn('api_partner_id', 'api_partners.id')])
            ->when(trim((string) $request->input('filter.q')), fn (Builder $q, $term) => $q->where(fn (Builder $w) => $w->where('name', 'like', "%{$term}%")->orWhere('website', 'like', "%{$term}%")))
            ->when($request->input('filter.status'), fn (Builder $q, $status) => $q->whereIn('status', (array) (is_string($status) ? explode(',', $status) : $status)));
        $sort = (string) $request->query('sort', 'name');
        $column = ['name' => 'name', 'created_at' => 'created_at', 'updated_at' => 'updated_at'][ltrim($sort, '-')] ?? 'name';
        $query->orderBy($column, str_starts_with($sort, '-') ? 'desc' : 'asc');

        return $this->page($query->paginate($this->perPage($request)), fn (ApiPartner $p) => PartnerPresent::adminPartner($p));
    }

    /** Counts for the menu and the partners page. */
    public function summary(): JsonResponse
    {
        return response()->json(['data' => [
            'partners' => ApiPartner::where('status', ApiPartner::ACTIVE)->count(),
            'stories_in_review' => PartnerSubmission::whereHas('article', fn (Builder $q) => $q->whereIn('status', ['draft', 'in_review', 'verified']))->count(),
            'failed_webhooks' => WebhookDelivery::where('status', WebhookDelivery::FAILED)->where('created_at', '>=', now()->subDays(7))->count(),
            'feed_errors' => ApiPartner::where('feed_enabled', true)->whereNotNull('feed_error')->count(),
            'scopes' => collect(ApiPartner::SCOPES)->map(fn ($label, $key) => ['value' => $key, 'label' => $label])->values(),
            'events' => collect(PartnerWebhook::EVENTS)->map(fn ($scope, $event) => ['value' => $event, 'scope' => $scope])->values(),
        ]]);
    }

    public function show(ApiPartner $partner): JsonResponse
    {
        return response()->json(['data' => $this->present($partner)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $partner = ApiPartner::create($data + ['slug' => $this->uniqueSlug($data['name']), 'status' => ApiPartner::ACTIVE, 'created_by' => $request->user()->id]);

        return response()->json(['message' => 'Partner added. Next, make a key for them.', 'data' => $this->present($partner)], 201);
    }

    public function update(Request $request, ApiPartner $partner): JsonResponse
    {
        $partner->update($this->validated($request, $partner));

        return response()->json(['message' => 'Partner saved.', 'data' => $this->present($partner)]);
    }

    /** POST /admin/partners/{id}/status { action: suspend|activate } */
    public function status(Request $request, ApiPartner $partner): JsonResponse
    {
        $action = $request->validate(['action' => ['required', Rule::in(['suspend', 'activate'])]])['action'];
        $partner->update(['status' => $action === 'suspend' ? ApiPartner::SUSPENDED : ApiPartner::ACTIVE]);

        return response()->json([
            'message' => $action === 'suspend' ? 'Access paused. Their keys stop working straight away.' : 'Access switched back on.',
            'data' => $this->present($partner),
        ]);
    }

    public function destroy(ApiPartner $partner): JsonResponse
    {
        $partner->delete();

        return response()->json(['message' => 'Partner deleted, with their keys and webhooks. Stories they sent stay in the newsroom.']);
    }

    // ---- keys -------------------------------------------------------------------------------------

    public function keys(ApiPartner $partner): JsonResponse
    {
        return response()->json(['data' => $partner->keys()->with('creator')->latest()->get()->map(fn (ApiKey $k) => PartnerPresent::adminKey($k))]);
    }

    /** POST /admin/partners/{id}/keys { name, expires_in_days? } — the key is in this answer only. */
    public function storeKey(Request $request, ApiPartner $partner): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:1095'],
        ], ['name.required' => 'Please name the key, e.g. "Production server".']);
        [$key, $plain] = ApiKey::issue($partner, $data['name'], $request->user(), isset($data['expires_in_days']) ? now()->addDays((int) $data['expires_in_days']) : null);

        return response()->json([
            'message' => 'Key made. Copy it now: it will not be shown again.',
            'data' => PartnerPresent::adminKey($key->load('creator')) + ['key' => $plain],
        ], 201);
    }

    public function revokeKey(ApiPartner $partner, ApiKey $key): JsonResponse
    {
        abort_unless($key->api_partner_id === $partner->id, 404);
        $key->forceFill(['revoked_at' => $key->revoked_at ?? now()])->save();

        return response()->json(['message' => 'Key revoked. Calls with it are refused from now on.', 'data' => PartnerPresent::adminKey($key)]);
    }

    // ---- webhooks ---------------------------------------------------------------------------------

    public function webhooks(ApiPartner $partner): JsonResponse
    {
        return response()->json(['data' => $partner->webhooks()->latest()->get()->map(fn (PartnerWebhook $w) => PartnerPresent::adminWebhook($w))]);
    }

    /** POST /admin/partners/{id}/webhooks { url, events[] } — the signing secret is in this answer only. */
    public function storeWebhook(Request $request, ApiPartner $partner, SafeHttp $http): JsonResponse
    {
        $data = $this->webhookData($request, $http);
        $secret = 'whsec_'.Str::random(40);
        $hook = $partner->webhooks()->create($data + ['secret' => $secret, 'is_active' => true]);

        return response()->json([
            'message' => 'Webhook added. Give the partner the signing secret now: it will not be shown again.',
            'data' => PartnerPresent::adminWebhook($hook) + ['secret' => $secret],
        ], 201);
    }

    public function updateWebhook(Request $request, ApiPartner $partner, PartnerWebhook $webhook, SafeHttp $http): JsonResponse
    {
        abort_unless($webhook->api_partner_id === $partner->id, 404);
        $data = $this->webhookData($request, $http) + $request->validate(['is_active' => ['boolean']]);
        if (($data['is_active'] ?? false) && ! $webhook->is_active) {
            $data['failure_count'] = 0;
        }
        $webhook->forceFill($data)->save();

        return response()->json(['message' => 'Webhook saved.', 'data' => PartnerPresent::adminWebhook($webhook)]);
    }

    /** POST …/webhooks/{id}/secret — a new signing secret (the old one stops working). */
    public function rotateSecret(ApiPartner $partner, PartnerWebhook $webhook): JsonResponse
    {
        abort_unless($webhook->api_partner_id === $partner->id, 404);
        $secret = 'whsec_'.Str::random(40);
        $webhook->forceFill(['secret' => $secret])->save();

        return response()->json(['message' => 'New signing secret made. The old one no longer works.', 'data' => PartnerPresent::adminWebhook($webhook) + ['secret' => $secret]]);
    }

    public function destroyWebhook(ApiPartner $partner, PartnerWebhook $webhook): JsonResponse
    {
        abort_unless($webhook->api_partner_id === $partner->id, 404);
        $webhook->delete();

        return response()->json(['message' => 'Webhook removed.']);
    }

    /** POST …/webhooks/{id}/test — sends a "ping" now and reports what the partner answered. */
    public function testWebhook(ApiPartner $partner, PartnerWebhook $webhook, Webhooks $webhooks): JsonResponse
    {
        abort_unless($webhook->api_partner_id === $partner->id, 404);
        $delivery = $webhook->deliveries()->create(['event' => 'ping', 'payload' => [], 'status' => WebhookDelivery::PENDING]);
        $delivery->forceFill(['payload' => ['id' => $delivery->ulid, 'event' => 'ping', 'created_at' => now()->toIso8601String(), 'data' => ['message' => 'Test from Cendol Satay']]])->save();
        $ok = $webhooks->attempt($delivery);
        if (! $ok) {
            $delivery->forceFill(['status' => WebhookDelivery::FAILED])->save();
        }

        return response()->json([
            'message' => $ok ? 'The partner\'s server answered '.$delivery->response_status.'. The webhook works.' : 'The test did not go through: '.($delivery->error ?? 'no answer').'.',
            'data' => PartnerPresent::adminDelivery($delivery->load('webhook')),
        ], $ok ? 200 : 422);
    }

    /** GET /admin/partners/{id}/deliveries?filter[status]=&filter[event]= */
    public function deliveries(Request $request, ApiPartner $partner): JsonResponse
    {
        $query = WebhookDelivery::whereIn('partner_webhook_id', $partner->webhooks()->select('id'))->with('webhook')
            ->when($request->input('filter.status'), fn (Builder $q, $s) => $q->whereIn('status', (array) (is_string($s) ? explode(',', $s) : $s)))
            ->when($request->input('filter.event'), fn (Builder $q, $e) => $q->where('event', $e))
            ->latest('id');

        return $this->page($query->paginate($this->perPage($request)), fn (WebhookDelivery $d) => PartnerPresent::adminDelivery($d));
    }

    /** POST …/deliveries/{id}/retry — sends it again now. */
    public function retryDelivery(ApiPartner $partner, WebhookDelivery $delivery, Webhooks $webhooks): JsonResponse
    {
        abort_unless($delivery->webhook?->api_partner_id === $partner->id, 404);
        $delivery->forceFill(['status' => WebhookDelivery::PENDING])->save();
        $ok = $webhooks->attempt($delivery);
        if (! $ok) {
            $delivery->forceFill(['status' => WebhookDelivery::FAILED])->save();
        }

        return response()->json([
            'message' => $ok ? 'Delivered.' : 'Still not accepted: '.($delivery->error ?? 'no answer').'.',
            'data' => PartnerPresent::adminDelivery($delivery->fresh('webhook')),
        ], $ok ? 200 : 422);
    }

    // ---- stories they sent, their feed, their calls -------------------------------------------------

    /** GET /admin/partner-submissions?filter[partner]=&filter[q]=&filter[via]= (every partner) */
    public function submissions(Request $request): JsonResponse
    {
        $query = PartnerSubmission::with(['partner', 'article'])
            ->when($request->input('filter.partner'), fn (Builder $q, $id) => $q->whereHas('partner', fn (Builder $p) => $p->where('ulid', $id)))
            ->when($request->input('filter.via'), fn (Builder $q, $via) => $q->where('via', $via))
            ->when($request->input('filter.status'), fn (Builder $q, $s) => $q->whereIn('status', (array) (is_string($s) ? explode(',', $s) : $s)))
            ->when(trim((string) $request->input('filter.q')), fn (Builder $q, $term) => $q->where('title', 'like', "%{$term}%"))
            ->latest('updated_at')->orderByDesc('id');

        return $this->page($query->paginate($this->perPage($request)), fn (PartnerSubmission $s) => PartnerPresent::adminSubmission($s));
    }

    /** POST /admin/partners/{id}/feed — reads the feed now. */
    public function fetchFeed(ApiPartner $partner, FeedReader $reader): JsonResponse
    {
        if (! $partner->feed_url) {
            throw new FriendlyException('Add the feed address first.', 'NO_FEED');
        }
        $result = $reader->fetch($partner);

        return response()->json([
            'message' => $result['error']
                ? 'The feed could not be read: '.$result['error']
                : "Feed read: {$result['read']} stories, {$result['new']} new, {$result['updated']} updated, {$result['skipped']} skipped (missing a title, link or enough text).",
            'data' => $result + ['partner' => $this->present($partner->fresh())],
        ], $result['error'] ? 422 : 200);
    }

    /** GET /admin/partners/{id}/requests?filter[result]=ok|refused — their calls, newest first. */
    public function requests(Request $request, ApiPartner $partner): JsonResponse
    {
        $query = DB::table('api_request_logs')->leftJoin('api_keys', 'api_keys.id', '=', 'api_request_logs.api_key_id')
            ->where('api_request_logs.api_partner_id', $partner->id)
            ->when($request->input('filter.result') === 'ok', fn ($q) => $q->where('api_request_logs.status', '<', 400))
            ->when($request->input('filter.result') === 'refused', fn ($q) => $q->where('api_request_logs.status', '>=', 400))
            ->select('api_request_logs.*', 'api_keys.name as key_name', 'api_keys.prefix as key_prefix')
            ->orderByDesc('api_request_logs.id');

        return $this->page($query->paginate($this->perPage($request)), fn ($r) => [
            'id' => $r->id,
            'method' => $r->method,
            'path' => $r->path,
            'status' => $r->status,
            'code' => $r->code,
            'ip' => $r->ip,
            'duration_ms' => $r->duration_ms,
            'key' => $r->key_name ? ['name' => $r->key_name, 'hint' => 'cs_'.$r->key_prefix.'_…'] : null,
            'created_at' => $r->created_at ? Carbon::parse($r->created_at)->toIso8601String() : null,
        ]);
    }

    // ---- helpers ----------------------------------------------------------------------------------

    private function present(ApiPartner $partner): array
    {
        $partner->loadMissing(['defaultCategory', 'creator'])->loadCount(['keys' => fn (Builder $q) => $q->whereNull('revoked_at')]);

        return PartnerPresent::adminPartner($partner, true);
    }

    private function validated(Request $request, ?ApiPartner $partner = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:120'],
            'contact_email' => ['nullable', 'email', 'max:190'],
            'allowed_ips' => ['present', 'array', 'max:50'],
            'allowed_ips.*' => ['string', 'max:64'],
            'scopes' => ['present', 'array'],
            'scopes.*' => [Rule::in(array_keys(ApiPartner::SCOPES))],
            'credit' => ['nullable', 'string', 'max:190'],
            'default_category' => ['nullable', 'string', 'exists:categories,slug'],
            'feed_url' => ['nullable', 'url:http,https', 'max:500'],
            'feed_enabled' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:3000'],
        ], ['name.required' => 'Please give the partner a name.']);

        $ips = AdminIpAllowlist::clean($data['allowed_ips']);
        foreach ($ips as $i => $ip) {
            if (! AdminIpAllowlist::valid($ip)) {
                throw new FriendlyException("“{$ip}” is not an IP address or range (e.g. 203.0.113.7 or 203.0.113.0/24).", 'VALIDATION_FAILED');
            }
        }
        if (($data['feed_enabled'] ?? false) && empty($data['feed_url'])) {
            throw new FriendlyException('Add the feed address before switching the hourly check on.', 'VALIDATION_FAILED');
        }
        if (($data['feed_enabled'] ?? false) && ! in_array('news:write', $data['scopes'], true)) {
            throw new FriendlyException('Reading their feed needs the “Send us stories” access.', 'VALIDATION_FAILED');
        }
        $data['allowed_ips'] = array_values(array_unique($ips));
        $data['scopes'] = array_values(array_unique($data['scopes']));
        $data['default_category_id'] = isset($data['default_category']) ? Category::where('slug', $data['default_category'])->value('id') : null;
        unset($data['default_category']);

        return $data;
    }

    private function webhookData(Request $request, SafeHttp $http): array
    {
        $data = $request->validate([
            'url' => ['required', 'url:https,http', 'max:500'],
            'events' => ['required', 'array', 'min:1'],
            'events.*' => [Rule::in(array_keys(PartnerWebhook::EVENTS))],
        ], ['events.required' => 'Choose at least one event.']);
        if (! str_starts_with($data['url'], 'https://') && ! config('partners.allow_private_urls')) {
            throw new FriendlyException('Webhook addresses must start with https://.', 'VALIDATION_FAILED');
        }
        $http->assertPublic($data['url']);
        $data['events'] = array_values(array_unique($data['events']));

        return $data;
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'partner';
        $slug = $base;
        $n = 2;
        while (ApiPartner::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$n}";
            $n++;
        }

        return $slug;
    }

    private function page(LengthAwarePaginator $page, callable $shape): JsonResponse
    {
        return response()->json([
            'data' => collect($page->items())->map($shape)->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem()],
        ]);
    }
}
