<?php

namespace Database\Seeders;

use App\Models\Billing\AdSlot;
use App\Models\Billing\Payment;
use App\Models\Billing\Placement;
use App\Models\Billing\Plan;
use App\Models\Directory\Business;
use App\Models\User;
use App\Services\Billing\BillingService;
use App\Services\Billing\PlacementService;
use App\Services\Billing\SubscriptionService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Sample plans and promotions on the sample places, for trying out Phase 5 locally. Never in production.
 *   php artisan db:seed --class=DemoPlacesSeeder   (first, if the sample places aren't there)
 *   php artisan db:seed --class=DemoSalesSeeder
 * It makes real (local) invoices with running numbers, paid by a sample owner whose email ends in @cendolsatay.test.
 */
class DemoSalesSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->error('Sample sales are for local testing only.');

            return;
        }
        $this->call(MonetisationSeeder::class);
        config(['mail.default' => 'array']);

        $places = Business::where('submitted_note', 'sample')->where('status', Business::ACTIVE)->orderBy('id')->limit(3)->get();
        if ($places->count() < 3) {
            $this->command?->warn('Run DemoPlacesSeeder first: sample sales need three sample places.');

            return;
        }
        $owner = User::firstOrCreate(['email' => 'sample.owner@cendolsatay.test'], [
            'name' => 'Sample Owner', 'password' => Str::password(24), 'status' => User::STATUS_ACTIVE, 'email_verified_at' => now(),
        ]);
        $owner->assignRole('business-owner');
        foreach ($places as $place) {
            $place->members()->syncWithoutDetaching([$owner->id => ['role' => 'owner']]);
        }

        $subs = app(SubscriptionService::class);
        $billing = app(BillingService::class);
        $promos = app(PlacementService::class);
        $pay = function ($invoice) use ($billing, $owner) {
            $billing->recordPayment($invoice, ['kind' => Payment::KIND_PAYMENT, 'method' => 'bank_transfer', 'reference' => 'SAMPLE', 'amount' => $invoice->total_sen / 100, 'paid_on' => today()->toDateString(), 'notes' => 'Sample payment'], $owner, true);
        };

        [$first, $second, $third] = $places->all();
        if (! $first->subscriptions()->exists()) {
            $pay($subs->order($first, Plan::where('slug', 'pro')->first(), $owner)->invoice);
            $pay($subs->order($second, Plan::where('slug', 'basic')->first(), $owner)->invoice);
            $subs->order($third, Plan::where('slug', 'premium')->first(), $owner); // left waiting for payment
        }

        if (! Placement::whereIn('business_id', $places->pluck('id'))->exists()) {
            $book = fn (Business $b, string $slot, int $fromDay, int $toDay, ?string $headline, ?int $sectorId = null) => Placement::create([
                'business_id' => $b->id,
                'ad_slot_id' => AdSlot::where('slug', $slot)->value('id'),
                'sector_id' => $sectorId,
                'headline' => $headline,
                'starts_on' => today()->addDays($fromDay),
                'ends_on' => today()->addDays($toDay),
                'status' => Placement::REVIEW,
                'price_sen' => ($toDay - $fromDay + 1) * AdSlot::where('slug', $slot)->value('price_per_day_sen'),
                'ordered_by' => $owner->id,
            ]);
            $staff = User::role('super-admin')->first() ?? $owner;
            foreach ([$book($first, 'home_top', 0, 6, 'Sample: try our new kaya toast set'), $book($second, 'shoutout_strip', 0, 4, 'Sample: grand opening this weekend, free drinks for the first 50!')] as $placement) {
                $promos->approve($placement, $staff);
                $pay($placement->fresh()->invoice);
            }
            $book($third, 'sector_top', 2, 8, null, $third->sector_id); // waiting for a staff check
        }

        $this->command?->info('Sample plans and promotions added for: '.$places->map->displayName()->join(', '));
    }
}
