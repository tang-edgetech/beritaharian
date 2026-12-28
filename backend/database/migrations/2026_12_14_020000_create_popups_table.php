<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Landing popups: a picture advert (or short message) that opens over the page.
 * `settings` holds its look, transition, when it opens, how it closes and how often a reader sees it (see Popup::DEFAULTS).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('popups', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->string('name', 120); // staff-only label
            $table->json('title')->nullable();
            $table->json('body')->nullable();
            $table->json('button_label')->nullable();
            $table->foreignId('image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('action_type', 20)->default('link'); // link | new_tab | whatsapp | email | none
            $table->string('action_value', 500)->nullable();
            $table->string('action_message', 300)->nullable();
            $table->foreignId('business_id')->nullable()->constrained('businesses')->nullOnDelete();
            $table->boolean('is_sponsored')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('priority')->default(0); // higher opens first when several fit a page
            $table->json('settings')->nullable();
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('clicks')->default(0);
            $table->unsignedInteger('closes')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['is_active', 'priority']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('popups');
    }
};
