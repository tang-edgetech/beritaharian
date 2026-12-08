<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Business website statistics, one row per site per day: visits and taps on the WhatsApp, call and
| directions buttons; and, separately, how many visits reached each section of the page.
| No visitor details are stored, only the counts.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_daily_stats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_site_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->unsignedInteger('visits')->default(0);
            $table->unsignedInteger('whatsapp')->default(0);
            $table->unsignedInteger('calls')->default(0);
            $table->unsignedInteger('directions')->default(0);
            $table->unique(['business_site_id', 'day']);
        });

        Schema::create('site_daily_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_site_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('section', 20);
            $table->unsignedInteger('views')->default(0);
            $table->unique(['business_site_id', 'day', 'section']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_daily_sections');
        Schema::dropIfExists('site_daily_stats');
    }
};
