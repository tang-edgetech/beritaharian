<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Phase 5: monetisation, billed through the Phase 4 invoices.
| A business subscribes to a plan (perks such as more photos and page-view stats) and can book
| promotion slots ("Sponsored" cards and shout-outs) for chosen dates. Each order makes an invoice;
| when the invoice is fully paid the subscription or booking switches on by itself.
| Paid businesses never get a boost in reviews or the normal list order, only in labelled slots.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->unsignedBigInteger('price_sen')->default(0);
            $table->string('interval', 10)->default('month');   // month, year
            $table->json('features')->nullable();                // max_photos, badge, analytics, slot_discount_percent
            $table->boolean('is_active')->default(true);
            $table->boolean('is_default')->default(false);       // the free plan every listing starts on
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->ulid('ulid')->unique();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained()->restrictOnDelete();
            $table->string('status', 20)->default('pending')->index(); // pending (awaiting payment), active, past_due, cancelled, expired
            $table->unsignedBigInteger('price_sen');             // locked at order time
            $table->string('interval', 10);
            $table->date('current_period_start')->nullable();
            $table->date('current_period_end')->nullable()->index();
            $table->boolean('cancel_at_period_end')->default(false);
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete(); // latest invoice
            $table->timestamp('activated_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('ordered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['business_id', 'status']);
        });

        // Where a promotion can show. Staff set the price per day and how many can share a day.
        Schema::create('ad_slots', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();                // home_top, sector_top, area_top, shoutout_strip
            $table->json('name');
            $table->json('description')->nullable();
            $table->string('kind', 12)->default('card');         // card (a sponsored place card), shoutout (a short line of text)
            $table->string('scope', 10)->default('none');        // none, sector, area: what the buyer must choose
            $table->unsignedBigInteger('price_per_day_sen');
            $table->unsignedSmallInteger('capacity')->default(3); // bookings that can run on the same day (and same sector/area)
            $table->unsignedSmallInteger('min_days')->default(1);
            $table->unsignedSmallInteger('max_days')->default(30);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('placements', function (Blueprint $table) {
            $table->id();
            $table->ulid('ulid')->unique();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('ad_slot_id')->constrained()->restrictOnDelete();
            $table->foreignId('sector_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('area_id')->nullable()->constrained()->nullOnDelete();
            $table->string('headline', 120)->nullable();         // the shout-out text, or a line on the sponsored card
            $table->date('starts_on')->index();
            $table->date('ends_on')->index();
            $table->string('status', 20)->default('review')->index(); // review, awaiting_payment, scheduled, rejected, cancelled
            $table->unsignedBigInteger('price_sen');
            $table->unsignedBigInteger('discount_sen')->default(0);
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->string('review_note', 500)->nullable();      // reason when rejected, shown to the owner
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->unsignedInteger('position')->default(0);     // order inside a slot, drag and drop
            $table->unsignedInteger('impressions')->default(0);
            $table->unsignedInteger('clicks')->default(0);
            $table->foreignId('ordered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Page views per place per day, for owners on plans with stats.
        Schema::create('business_daily_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('contact_clicks')->default(0);
            $table->unique(['business_id', 'day']);
        });

        Schema::table('billing_customers', function (Blueprint $table) {
            $table->foreignId('business_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('driver', 30)->default('manual')->after('method'); // manual bank transfer now; gateways later
            $table->string('gateway_ref', 120)->nullable()->after('driver');
            $table->foreignId('submitted_by')->nullable()->after('recorded_by')->constrained('users')->nullOnDelete(); // owner who uploaded the slip
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->timestamp('emailed_at')->nullable()->after('issued_at');
            $table->timestamp('reminded_at')->nullable()->after('emailed_at');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', fn (Blueprint $table) => $table->dropColumn(['emailed_at', 'reminded_at']));
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('submitted_by');
            $table->dropColumn(['driver', 'gateway_ref']);
        });
        Schema::table('billing_customers', fn (Blueprint $table) => $table->dropConstrainedForeignId('business_id'));
        Schema::dropIfExists('business_daily_views');
        Schema::dropIfExists('placements');
        Schema::dropIfExists('ad_slots');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
    }
};
