<?php

use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The home page slider: picture banners that open a website, WhatsApp chat or e-mail. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('banners', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->json('title');
            $table->json('subtitle')->nullable();
            $table->json('button_label')->nullable();
            $table->foreignId('image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('action_type', 20)->default('link'); // link | new_tab | whatsapp | email | none
            $table->string('action_value', 500)->nullable();     // URL, phone number or e-mail address
            $table->string('action_message', 300)->nullable();   // WhatsApp greeting or e-mail subject
            $table->boolean('is_sponsored')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->unsignedInteger('clicks')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['is_active', 'position']);
        });

        if (Schema::hasTable('permissions') && Schema::hasTable('roles')) {
            (new RolesAndPermissionsSeeder)->run();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('banners');
    }
};
