<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One row per "Pay online" attempt. The payment itself (payments table, with its receipt) is only
 * created once the gateway confirms the money arrived, so an abandoned checkout never blocks the invoice.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_checkouts', function (Blueprint $table) {
            $table->id();
            $table->ulid('ulid')->unique();
            $table->foreignId('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('driver', 30); // billplz, paypal
            $table->string('method', 30); // fpx, card, duitnow_qr, ewallet, paypal
            $table->string('option_code', 40)->nullable(); // bank or wallet code sent to the gateway
            $table->unsignedBigInteger('amount_sen');
            $table->string('status', 20)->default('open'); // open, paid, failed, cancelled, review
            $table->string('gateway_ref', 120)->nullable(); // Billplz bill id or PayPal order id
            $table->string('gateway_txn', 120)->nullable(); // transaction or capture id once paid
            $table->string('return_path', 255); // where the payer goes back to on the public site
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->string('note', 255)->nullable();
            $table->timestamps();

            $table->unique(['driver', 'gateway_ref']);
            $table->index(['invoice_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_checkouts');
    }
};
