<?php

use Database\Seeders\RolesAndPermissionsSeeder;
use Database\Seeders\WebsiteSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Business websites hosted on Cendol Satay (/site/{business slug}).
 * Templates are sets of sections staff can switch on or off and price by plan; each business has at most one site.
 * The owner edits a draft, sends it for review, and staff publish it: the public only ever sees `published`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_templates', function (Blueprint $table) {
            $table->id();
            $table->string('key', 40)->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->json('sections');                 // section keys this template offers, in their starting order
            $table->json('colors');                   // colour presets offered, first is the default
            $table->boolean('is_starter')->default(false); // in every plan with a website; others need "Every website template"
            $table->boolean('is_active')->default(true);
            $table->foreignId('preview_id')->nullable()->constrained('media')->nullOnDelete();
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('business_sites', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('business_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('site_template_id')->constrained()->restrictOnDelete();
            $table->string('color', 20);
            $table->json('draft');                    // { sections: [{ key, on, page, data }] } being edited
            $table->json('pending')->nullable();      // the copy sent for review: { template, color, sections }
            $table->json('published')->nullable();    // what the public sees: { template, color, sections }
            $table->string('status', 20)->default('draft');  // draft | live | suspended
            $table->string('review', 20)->default('none');   // none | pending | rejected
            $table->string('review_note', 500)->nullable();
            $table->boolean('is_custom')->default(false);    // custom layout (paid separately): plan limits don't apply
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->unsignedInteger('views')->default(0);
            $table->timestamps();
            $table->index(['status', 'review']);
        });

        if (Schema::hasTable('permissions') && Schema::hasTable('roles')) {
            (new RolesAndPermissionsSeeder)->run();
        }
        if (Schema::hasTable('plans')) {
            (new WebsiteSeeder)->run();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('business_sites');
        Schema::dropIfExists('site_templates');
    }
};
