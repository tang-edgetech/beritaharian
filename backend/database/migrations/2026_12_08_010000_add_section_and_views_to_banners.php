<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Banners can also be pinned to the top of a news section (e.g. Events) for a set period,
 * and count how often they were seen, so staff can see how a promotion is doing.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->string('section', 60)->nullable()->after('level'); // news section slug; null = home page
            $table->unsignedInteger('views')->default(0)->after('clicks');
            $table->index(['section', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->dropIndex(['section', 'is_active']);
            $table->dropColumn(['section', 'views']);
        });
    }
};
