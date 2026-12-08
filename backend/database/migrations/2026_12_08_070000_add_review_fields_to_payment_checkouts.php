<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Online payments in the admin: what the gateway actually took (paid_sen), when we last asked the gateway
 * (checked_at), and how staff settled money that could not be applied to its invoice (resolution).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_checkouts', function (Blueprint $table) {
            $table->unsignedBigInteger('paid_sen')->nullable()->after('amount_sen');
            $table->timestamp('checked_at')->nullable()->after('paid_at');
            $table->string('resolution', 20)->nullable()->after('note'); // applied, refunded, other
            $table->foreignId('resolved_by')->nullable()->after('resolution')->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable()->after('resolved_by');
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('payment_checkouts', function (Blueprint $table) {
            $table->dropIndex(['status', 'created_at']);
            $table->dropConstrainedForeignId('resolved_by');
            $table->dropColumn(['paid_sen', 'checked_at', 'resolution', 'resolved_at']);
        });
    }
};
