<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Banner levels (premium hero slider, standard cards, basic tiles) so paid placements can later set where a banner shows,
 * and the running marquee for hot deals, limited offers and urgent notices.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->string('level', 12)->default('premium')->after('id'); // premium | standard | basic
            $table->foreignId('business_id')->nullable()->after('level')->constrained('businesses')->nullOnDelete();
            $table->index(['level', 'is_active', 'position']);
        });

        Schema::create('marquee_items', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->string('kind', 16)->default('hot_deal'); // hot_deal | limited_offer | urgent | notice
            $table->json('text');
            $table->string('action_type', 20)->default('none'); // link | new_tab | whatsapp | email | none
            $table->string('action_value', 500)->nullable();
            $table->string('action_message', 300)->nullable();
            $table->foreignId('business_id')->nullable()->constrained('businesses')->nullOnDelete();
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
    }

    public function down(): void
    {
        Schema::dropIfExists('marquee_items');
        Schema::table('banners', function (Blueprint $table) {
            $table->dropConstrainedForeignId('business_id');
            $table->dropIndex(['level', 'is_active', 'position']);
            $table->dropColumn('level');
        });
    }
};
