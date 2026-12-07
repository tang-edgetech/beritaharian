<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Owners asking for a custom website layout beyond the templates. Staff reply with a quote, which is a
| normal invoice; once it is paid they build the layout and mark the request done.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_layout_requests', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('message');
            $table->string('status', 12)->default('new')->index(); // new|quoted|paid|done|declined
            $table->unsignedInteger('quote_sen')->nullable();
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->string('staff_note', 500)->nullable();
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('handled_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_layout_requests');
    }
};
