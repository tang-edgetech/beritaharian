<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Links a place to its Google Maps listing. Only the place ID is stored (Google allows keeping it);
 * the rating and photos are fetched live and cached briefly, as Google's terms ask.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $table) {
            $table->string('google_place_id', 255)->nullable()->after('slug');
        });
    }

    public function down(): void
    {
        Schema::table('businesses', function (Blueprint $table) {
            $table->dropColumn('google_place_id');
        });
    }
};
