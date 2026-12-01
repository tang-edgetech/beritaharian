<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Phones running the app: one row per Expo push token, linked to a reader while they are signed in. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('push_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('token', 191)->unique();
            $table->string('platform', 10);
            $table->boolean('breaking_news')->default(true);
            $table->boolean('report_updates')->default(true);
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
            $table->index(['breaking_news']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_devices');
    }
};
