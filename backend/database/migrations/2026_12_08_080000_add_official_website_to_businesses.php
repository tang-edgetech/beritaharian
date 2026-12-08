<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| The business's own website ("Official Website" on the place page). A link an owner types waits for a staff
| check before it shows; links staff typed, or that were already there, count as checked. The owner picks which
| button leads the profile when they also have a landing page here. Taps on it are counted for the owner's stats.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $table) {
            $table->timestamp('website_checked_at')->nullable()->after('contacts');
            $table->foreignId('website_checked_by')->nullable()->after('website_checked_at')->constrained('users')->nullOnDelete();
            $table->string('profile_button', 12)->nullable()->after('website_checked_by'); // official | landing
        });
        Schema::table('business_daily_views', function (Blueprint $table) {
            $table->unsignedInteger('website_clicks')->default(0)->after('contact_clicks');
        });

        // links already on the map were added or approved by staff
        DB::table('businesses')->whereNotNull('contacts')->orderBy('id')->each(function ($row) {
            $contacts = json_decode((string) $row->contacts, true);
            if (is_array($contacts) && ! empty($contacts['website'])) {
                DB::table('businesses')->where('id', $row->id)->update(['website_checked_at' => now()]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('business_daily_views', fn (Blueprint $table) => $table->dropColumn('website_clicks'));
        Schema::table('businesses', function (Blueprint $table) {
            $table->dropConstrainedForeignId('website_checked_by');
            $table->dropColumn(['website_checked_at', 'profile_button']);
        });
    }
};
