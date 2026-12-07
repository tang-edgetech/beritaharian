<?php

use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Readers can send photos of a place. Each one is checked on upload (size, resolution, blur, lighting,
| duplicates) and waits for staff with "directory.photos" to approve it before anyone else sees it.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('place_photo_submissions', function (Blueprint $table) {
            $table->id();
            $table->ulid('ulid')->unique();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('media_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('caption', 200)->nullable();
            $table->string('status', 20)->default('pending')->index();
            // what the upload checks measured: width, height, bytes, sharpness, brightness, dhash
            $table->json('checks')->nullable();
            $table->string('reject_reason', 300)->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
            $table->index(['business_id', 'status']);
            $table->index(['user_id', 'created_at']);
        });

        // adds the new "directory.photos" permission and gives it to Admin and Moderator
        if (Schema::hasTable('permissions') && Schema::hasTable('roles')) {
            (new RolesAndPermissionsSeeder)->run();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('place_photo_submissions');
    }
};
