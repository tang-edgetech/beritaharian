<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| Alerts about things that pass (a flood, a crash) end by themselves unless someone nearby says it's still there.
| Each incident type has its own time; types without one (a broken streetlight) stay up until staff mark them resolved.
*/
return new class extends Migration
{
    private const PASSING = ['flood', 'accident', 'fire', 'safety', 'animals', 'other'];

    public function up(): void
    {
        Schema::table('incident_types', fn (Blueprint $table) => $table->unsignedSmallInteger('expires_after_hours')->nullable()->after('default_severity'));
        Schema::table('incidents', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->index()->after('alert_published_at'); // when it ends unless confirmed again
            $table->timestamp('expired_at')->nullable()->after('expires_at'); // set when it ended by itself, not by staff
        });
        // answered from close by; the reader's position itself is never kept
        Schema::table('incident_reactions', fn (Blueprint $table) => $table->boolean('nearby')->default(false)->after('status_at'));

        DB::table('incident_types')->whereIn('slug', self::PASSING)->update(['expires_after_hours' => 24]);
        // alerts already on the site get one more day, so people nearby have a chance to answer
        DB::table('incidents')->where('status', 'verified')->whereNotNull('alert_published_at')
            ->whereIn('incident_type_id', DB::table('incident_types')->whereNotNull('expires_after_hours')->select('id'))
            ->update(['expires_at' => now()->addDay()]);
    }

    public function down(): void
    {
        Schema::table('incident_reactions', fn (Blueprint $table) => $table->dropColumn('nearby'));
        Schema::table('incidents', function (Blueprint $table) {
            $table->dropIndex(['expires_at']);
            $table->dropColumn(['expires_at', 'expired_at']);
        });
        Schema::table('incident_types', fn (Blueprint $table) => $table->dropColumn('expires_after_hours'));
    }
};
