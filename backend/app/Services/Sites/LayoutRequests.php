<?php

namespace App\Services\Sites;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Invoice;
use App\Models\Directory\Business;
use App\Models\Site\SiteLayoutRequest;
use App\Models\User;
use App\Services\Billing\OrderBilling;
use App\Support\Money;

/**
 * Custom website layouts: the owner describes what they want, staff send a quote as a normal invoice,
 * the invoice is paid (ActivatePaidOrders), staff build it and mark the request done.
 */
class LayoutRequests
{
    public function __construct(private OrderBilling $billing) {}

    public function ask(Business $business, User $owner, string $message): SiteLayoutRequest
    {
        if (SiteLayoutRequest::where('business_id', $business->id)->whereIn('status', SiteLayoutRequest::OPEN)->exists()) {
            throw new FriendlyException(__('You already have a request with us. We’ll reply to that one first.'), 'REQUEST_OPEN');
        }

        $request = SiteLayoutRequest::create(['business_id' => $business->id, 'user_id' => $owner->id, 'message' => $message]);
        activity('directory')->causedBy($owner)->performedOn($business)->event('layout_requested')->log('Custom website layout requested');

        return $request;
    }

    /** Issues the quote as an invoice (emailed to the owner) for the amount in ringgit. */
    public function quote(SiteLayoutRequest $request, float $amount, string $description, ?string $note, User $staff): SiteLayoutRequest
    {
        if ($request->status !== SiteLayoutRequest::NEW) {
            throw new FriendlyException('This request already has a quote or is closed.', 'REQUEST_NOT_NEW');
        }
        $business = $request->business;
        $orderer = $request->user ?? $business->members()->first() ?? $staff;
        $invoice = $this->billing->invoice($business, $orderer, $staff, [[
            'description' => $description,
            'quantity' => 1,
            'unit' => 'job',
            'unit_price_sen' => Money::toSen($amount),
            'billable' => $request,
        ]], 'Custom website layout');

        $request->update([
            'status' => SiteLayoutRequest::QUOTED,
            'quote_sen' => Money::toSen($amount),
            'invoice_id' => $invoice->id,
            'staff_note' => $note,
            'handled_by' => $staff->id,
            'handled_at' => now(),
        ]);

        return $request;
    }

    /** The quote invoice is fully paid: staff can start building. */
    public function paid(SiteLayoutRequest $request): void
    {
        if ($request->status === SiteLayoutRequest::QUOTED) {
            $request->update(['status' => SiteLayoutRequest::PAID]);
        }
    }

    /** The custom layout is built: the website is marked custom so owners' template limits no longer apply to it. */
    public function done(SiteLayoutRequest $request, User $staff, ?string $note = null): SiteLayoutRequest
    {
        if (! in_array($request->status, [SiteLayoutRequest::NEW, SiteLayoutRequest::PAID], true)) {
            throw new FriendlyException($request->status === SiteLayoutRequest::QUOTED
                ? 'The quote isn’t paid yet. Wait for the payment, or decline the request.'
                : 'This request is already closed.', 'REQUEST_NOT_READY');
        }
        $request->business->site?->update(['is_custom' => true]);
        $request->update(['status' => SiteLayoutRequest::DONE, 'staff_note' => $note ?? $request->staff_note, 'handled_by' => $staff->id, 'handled_at' => now()]);

        return $request;
    }

    /** Turns a request down; an unpaid quote invoice is voided. */
    public function decline(SiteLayoutRequest $request, User $staff, string $note): SiteLayoutRequest
    {
        if (! in_array($request->status, [SiteLayoutRequest::NEW, SiteLayoutRequest::QUOTED], true)) {
            throw new FriendlyException('Only new or quoted requests can be declined. A paid one needs a refund from Billing first.', 'REQUEST_NOT_OPEN');
        }
        if ($request->invoice) {
            $this->billing->voidUnpaid($request->invoice, 'Custom layout request declined: '.$note, $staff);
        }
        $request->update(['status' => SiteLayoutRequest::DECLINED, 'staff_note' => $note, 'handled_by' => $staff->id, 'handled_at' => now()]);

        return $request;
    }

    /** As staff and owners see it. Owners don't get the staff member's name. */
    public static function present(SiteLayoutRequest $r, bool $admin = false): array
    {
        $invoice = $r->invoice;
        $data = [
            'id' => $r->ulid,
            'status' => $r->status,
            'message' => $r->message,
            'quote' => $r->quote_sen !== null ? Money::format($r->quote_sen) : null,
            'invoice' => $invoice ? ['id' => $invoice->ulid, 'number' => $invoice->number, 'status' => $invoice->status, 'is_paid' => $invoice->status === Invoice::PAID] : null,
            'staff_note' => $r->staff_note,
            'created_at' => $r->created_at?->toIso8601String(),
            'handled_at' => $r->handled_at?->toIso8601String(),
        ];
        if ($admin) {
            $business = $r->business;
            $data += [
                'quote_sen' => $r->quote_sen,
                'business' => $business ? ['id' => $business->ulid, 'name' => $business->displayName(), 'slug' => $business->slug, 'plan' => $business->currentPlan()?->getTranslation('name', 'en')] : null,
                'site' => $business?->site ? ['id' => $business->site->ulid, 'state' => $business->site->state(), 'is_custom' => $business->site->is_custom] : null,
                'requested_by' => $r->user ? ['name' => $r->user->name, 'email' => $r->user->email] : null,
                'handled_by' => $r->handler?->name,
            ];
        }

        return $data;
    }
}
