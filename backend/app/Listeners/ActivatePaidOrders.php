<?php

namespace App\Listeners;

use App\Events\InvoicePaid;
use App\Models\Billing\Placement;
use App\Models\Billing\Subscription;
use App\Models\Site\SiteLayoutRequest;
use App\Services\Billing\PlacementService;
use App\Services\Billing\SubscriptionService;
use App\Services\Sites\LayoutRequests;

/** Switches on the plans, promotion bookings and custom website work billed on an invoice once it is fully paid. */
class ActivatePaidOrders
{
    public function __construct(private SubscriptionService $subscriptions, private PlacementService $placements, private LayoutRequests $layouts) {}

    public function handle(InvoicePaid $event): void
    {
        foreach ($event->invoice->lines()->whereNotNull('billable_type')->get() as $line) {
            $billable = $line->billable;
            match (true) {
                $billable instanceof Subscription => $this->subscriptions->paid($billable, $event->invoice),
                $billable instanceof Placement => $this->placements->paid($billable),
                $billable instanceof SiteLayoutRequest => $this->layouts->paid($billable),
                default => null,
            };
        }
    }
}
