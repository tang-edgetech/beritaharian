<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Billing\CreditNote;
use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\Directory\BusinessClaim;
use App\Models\Directory\Review;
use App\Models\LoginHistory;
use App\Models\News\Article;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Spatie\Activitylog\Models\Activity;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LogController extends Controller
{
    private const EXPORT_LIMIT = 10000;

    /** Change log (audit log): who changed what, with old and new values. Read-only. */
    public function audit(Request $request): JsonResponse
    {
        $page = $this->auditQuery()
            ->paginate($this->perPage($request))
            ->withQueryString();

        $page->getCollection()->transform(fn (Activity $a) => $this->auditRow($a));

        return response()->json($page);
    }

    /** GET admin/audit-logs/export?format=csv|json&ids=1,2: the ticked entries, or everything matching the filters (newest 10,000). */
    public function auditExport(Request $request): StreamedResponse|JsonResponse
    {
        $rows = $this->exportRows($request, $this->auditQuery())->map(fn (Activity $a) => $this->auditRow($a));

        return $this->export($request, 'change-log', $rows, [
            'When' => fn ($r) => $r['created_at'],
            'Who' => fn ($r) => $r['by']['name'],
            'Area' => fn ($r) => $r['area'],
            'What happened' => fn ($r) => $r['description'],
            'Item' => fn ($r) => $r['subject'] ? $r['subject']['type'].': '.$r['subject']['label'] : '',
            'Result' => fn () => 'Success',
            'Before' => fn ($r) => $r['old'] ? json_encode($r['old'], JSON_UNESCAPED_UNICODE) : '',
            'After' => fn ($r) => $r['new'] ? json_encode($r['new'], JSON_UNESCAPED_UNICODE) : '',
        ]);
    }

    private function auditQuery(): QueryBuilder
    {
        return QueryBuilder::for(Activity::query()->with(['causer', 'subject']))
            ->allowedFilters(
                AllowedFilter::callback('q', fn (Builder $q, $v) => $q->where('description', 'like', "%{$v}%")),
                AllowedFilter::exact('log_name'),
                AllowedFilter::exact('event'),
                AllowedFilter::callback('causer', fn (Builder $q, $v) => $q->where('causer_type', User::class)
                    ->where('causer_id', User::withTrashed()->where('ulid', $v)->value('id'))),
                // changes made to one person's account
                AllowedFilter::callback('subject_user', fn (Builder $q, $v) => $q->where('subject_type', User::class)
                    ->where('subject_id', User::withTrashed()->where('ulid', $v)->value('id'))),
                AllowedFilter::callback('subject_article', fn (Builder $q, $v) => $q->where('subject_type', Article::class)
                    ->where('subject_id', Article::withTrashed()->where('ulid', $v)->value('id'))),
                // everything that happened to one place: the listing, its claims and its reviews
                AllowedFilter::callback('subject_business', function (Builder $q, $v) {
                    $id = Business::withTrashed()->where('ulid', $v)->value('id');
                    $q->where(fn (Builder $w) => $w
                        ->where(fn (Builder $s) => $s->where('subject_type', Business::class)->where('subject_id', $id))
                        ->orWhere(fn (Builder $s) => $s->where('subject_type', BusinessClaim::class)->whereIn('subject_id', BusinessClaim::where('business_id', $id)->select('id')))
                        ->orWhere(fn (Builder $s) => $s->where('subject_type', Review::class)->whereIn('subject_id', Review::withTrashed()->where('business_id', $id)->select('id'))));
                }),
                // everything that happened to one incident report: status changes, alert edits, file opens and handovers
                AllowedFilter::callback('subject_incident', function (Builder $q, $v) {
                    $id = Incident::withTrashed()->where('reference_no', $v)->value('id');
                    $q->where('subject_type', Incident::class)->where('subject_id', $id);
                }),
                // everything that happened to one invoice: the invoice, its payments and its credit notes
                AllowedFilter::callback('subject_invoice', function (Builder $q, $v) {
                    $invoice = Invoice::where('ulid', $v)->first();
                    $q->where(fn (Builder $w) => $w
                        ->where(fn (Builder $s) => $s->where('subject_type', Invoice::class)->where('subject_id', $invoice?->id))
                        ->orWhere(fn (Builder $s) => $s->where('subject_type', Payment::class)->whereIn('subject_id', Payment::where('invoice_id', $invoice?->id)->select('id')))
                        ->orWhere(fn (Builder $s) => $s->where('subject_type', CreditNote::class)->whereIn('subject_id', CreditNote::where('invoice_id', $invoice?->id)->select('id'))));
                }),
                AllowedFilter::callback('date_from', fn (Builder $q, $v) => $q->whereDate('created_at', '>=', $v)),
                AllowedFilter::callback('date_to', fn (Builder $q, $v) => $q->whereDate('created_at', '<=', $v)),
            )
            ->allowedSorts('created_at', 'log_name')
            ->defaultSort('-created_at');
    }

    private function auditRow(Activity $a): array
    {
        return [
            'id' => $a->id,
            'area' => $a->log_name,
            'event' => $a->event,
            'description' => $a->description,
            'by' => $a->causer ? ['id' => $a->causer->ulid ?? null, 'name' => $a->causer->name ?? 'System'] : ['id' => null, 'name' => 'System'],
            'subject' => $a->subject ? [
                'type' => class_basename($a->subject_type),
                'label' => $a->subject->name ?? $a->subject->label ?? $a->subject->number ?? $a->subject->receipt_number ?? ('#'.$a->subject_id),
            ] : null,
            'old' => $a->properties['old'] ?? null,
            'new' => $a->properties['attributes'] ?? null,
            'created_at' => $a->created_at->toIso8601String(),
        ];
    }

    /** Sign-in history: successful and failed sign-ins, with the review staff left on failed ones. */
    public function logins(Request $request): JsonResponse
    {
        $page = $this->loginQuery()
            ->paginate($this->perPage($request))
            ->withQueryString();

        $page->getCollection()->transform(fn (LoginHistory $l) => $this->loginRow($l));

        return response()->json($page);
    }

    /** GET admin/login-history/export?format=csv|json&ids=1,2: the ticked sign-ins, or everything matching the filters (newest 10,000). */
    public function loginExport(Request $request): StreamedResponse|JsonResponse
    {
        $rows = $this->exportRows($request, $this->loginQuery())->map(fn (LoginHistory $l) => $this->loginRow($l));

        return $this->export($request, 'sign-ins', $rows, [
            'When' => fn ($r) => $r['created_at'],
            'Account' => fn ($r) => $r['identifier'],
            'Person' => fn ($r) => $r['user']['name'] ?? '',
            'Result' => fn ($r) => $r['succeeded'] ? 'Success' : 'Failed',
            'Reason' => fn ($r) => $r['reason'] ?? '',
            'IP address' => fn ($r) => $r['ip'] ?? '',
            'Device' => fn ($r) => $r['user_agent'] ?? '',
            'Review' => fn ($r) => $r['review']['label'] ?? '',
            'Remark' => fn ($r) => $r['review']['note'] ?? '',
            'Reviewed by' => fn ($r) => $r['review']['by'] ?? '',
            'Reviewed at' => fn ($r) => $r['review']['at'] ?? '',
        ]);
    }

    /**
     * POST admin/login-history/review { ids[], status: noted|fixed|no_action|clear, note? }
     * Marks failed sign-ins as looked at. Successful ones are skipped; they need no review.
     */
    public function reviewLogins(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:500'],
            'ids.*' => ['integer'],
            'status' => ['required', Rule::in([...array_keys(LoginHistory::REVIEW_STATUSES), 'clear'])],
            'note' => ['nullable', 'string', 'max:500'],
        ], ['status.in' => 'Please choose noted, fixed or no action needed.']);

        $clear = $data['status'] === 'clear';
        $failed = LoginHistory::whereIn('id', $data['ids'])->where('succeeded', false);
        $count = (clone $failed)->count();
        $skipped = count(array_unique($data['ids'])) - $count;

        $failed->update($clear
            ? ['review_status' => null, 'review_note' => null, 'reviewed_by' => null, 'reviewed_at' => null]
            : ['review_status' => $data['status'], 'review_note' => $data['note'] ?? null, 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);

        if ($count) {
            activity('logs')->causedBy($request->user())->event('sign_ins_reviewed')
                ->withProperties(['attributes' => ['review' => $clear ? 'cleared' : LoginHistory::REVIEW_STATUSES[$data['status']], 'remark' => $data['note'] ?? null, 'sign_ins' => $count]])
                ->log($clear ? 'Cleared the review on failed sign-ins' : 'Reviewed failed sign-ins');
        }

        $label = $clear ? 'Review cleared on' : 'Marked as “'.LoginHistory::REVIEW_STATUSES[$data['status']].'”:';
        $message = $count
            ? "{$label} {$count} failed ".Str::plural('sign-in', $count).'.'
            : 'Only failed sign-ins can be reviewed, and none were selected.';
        if ($count && $skipped) {
            $message .= " {$skipped} successful ".Str::plural('one', $skipped).' skipped.';
        }

        return response()->json(['message' => $message, 'updated' => $count]);
    }

    private function loginQuery(): QueryBuilder
    {
        return QueryBuilder::for(LoginHistory::query()->with(['user', 'reviewer']))
            ->allowedFilters(
                AllowedFilter::callback('q', fn (Builder $q, $v) => $q->where(fn (Builder $w) => $w
                    ->where('identifier', 'like', "%{$v}%")->orWhere('ip', 'like', "%{$v}%")->orWhere('review_note', 'like', "%{$v}%"))),
                AllowedFilter::callback('succeeded', fn (Builder $q, $v) => $q->where('succeeded', $v === 'yes' || $v === true)),
                AllowedFilter::exact('reason'),
                // "to_review" = failed and nobody has looked yet
                AllowedFilter::callback('review', fn (Builder $q, $v) => $v === 'to_review'
                    ? $q->where('succeeded', false)->whereNull('review_status')
                    : $q->where('review_status', $v)),
                AllowedFilter::callback('date_from', fn (Builder $q, $v) => $q->whereDate('created_at', '>=', $v)),
                AllowedFilter::callback('date_to', fn (Builder $q, $v) => $q->whereDate('created_at', '<=', $v)),
            )
            ->allowedSorts('created_at', 'identifier')
            ->defaultSort('-created_at');
    }

    private function loginRow(LoginHistory $l): array
    {
        $reasons = [
            'wrong_password' => 'Wrong password', 'locked' => 'Locked after too many tries',
            'suspended' => 'Account suspended', 'banned' => 'Account banned', 'two_factor_failed' => 'Wrong two-step code',
        ];

        return [
            'id' => $l->id,
            'identifier' => $l->identifier,
            'user' => $l->user ? ['id' => $l->user->ulid, 'name' => $l->user->name] : null,
            'succeeded' => $l->succeeded,
            'reason' => $l->reason ? ($reasons[$l->reason] ?? $l->reason) : null,
            'ip' => $l->ip,
            'user_agent' => $l->user_agent,
            'review' => $l->review_status ? [
                'status' => $l->review_status,
                'label' => LoginHistory::REVIEW_STATUSES[$l->review_status] ?? $l->review_status,
                'note' => $l->review_note,
                'by' => $l->reviewer?->name,
                'at' => $l->reviewed_at?->toIso8601String(),
            ] : null,
            'created_at' => $l->created_at->toIso8601String(),
        ];
    }

    /** The ticked rows (ids=1,2,3) or, with none ticked, everything matching the filters, newest first, up to 10,000. */
    private function exportRows(Request $request, QueryBuilder $query): Collection
    {
        $ids = array_filter(array_map('intval', explode(',', (string) $request->query('ids', ''))));
        if ($ids) {
            $query->whereIn('id', $ids);
        }

        return $query->limit(self::EXPORT_LIMIT)->get();
    }

    /**
     * Sends rows as CSV (opens in Excel) or JSON.
     *
     * @param  array<string, callable>  $columns  CSV heading => value for one row
     */
    private function export(Request $request, string $name, Collection $rows, array $columns): StreamedResponse|JsonResponse
    {
        $format = $request->query('format') === 'json' ? 'json' : 'csv';
        $filename = $name.'-'.now()->format('Y-m-d-His').'.'.$format;

        activity('logs')->causedBy($request->user())->event('exported')
            ->withProperties(['attributes' => ['log' => $name, 'format' => $format, 'rows' => $rows->count()]])
            ->log('Exported '.$rows->count().' '.str_replace('-', ' ', $name).' '.Str::plural('row', $rows->count()));

        if ($format === 'json') {
            return response()->json(['exported_at' => now()->toIso8601String(), 'count' => $rows->count(), 'data' => $rows->values()], 200, [
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }

        return response()->streamDownload(function () use ($rows, $columns) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // so Excel reads names in any language correctly
            fputcsv($out, array_keys($columns));
            foreach ($rows as $row) {
                fputcsv($out, array_map(fn (callable $value) => $value($row), array_values($columns)));
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
