<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Events: what's on in Melaka, written as a short blog post with a button to the organiser's own form, tickets or site. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->ulid('ulid')->unique();
            $table->string('slug', 140)->unique();
            $table->json('title');
            $table->json('excerpt')->nullable();
            $table->json('body')->nullable();
            $table->string('kind', 20)->default('community')->index();
            $table->foreignId('cover_id')->nullable()->constrained('media')->nullOnDelete();
            $table->timestamp('starts_at')->nullable()->index();
            $table->timestamp('ends_at')->nullable()->index();
            $table->boolean('is_all_day')->default(false);
            $table->string('schedule_note', 120)->nullable();
            $table->timestamp('deadline_at')->nullable();
            $table->string('venue_name', 150)->nullable();
            $table->string('address', 255)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->foreignId('area_id')->nullable()->constrained('areas')->nullOnDelete();
            $table->foreignId('business_id')->nullable()->constrained('businesses')->nullOnDelete();
            $table->string('organiser_name', 150)->nullable();
            $table->string('price_type', 12)->default('free');
            $table->string('price_text', 80)->nullable();
            $table->string('cta_kind', 12)->default('link');
            $table->string('cta_label', 12)->default('info');
            $table->string('cta_url', 500)->nullable();
            $table->foreignId('cta_article_id')->nullable()->constrained('articles')->nullOnDelete();
            $table->string('status', 12)->default('draft')->index();
            $table->boolean('is_featured')->default(false);
            $table->text('review_note')->nullable();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('cta_clicks')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
