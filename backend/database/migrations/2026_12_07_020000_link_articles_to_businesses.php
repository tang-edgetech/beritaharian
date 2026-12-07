<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| A story can feature businesses (an anniversary, an opening, a promotion). Readers see the places in the story,
| and the place's page lists the stories about it. A story the business paid for or arranged is marked
| "Promotion" so readers always know.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('article_business', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
            $table->unique(['article_id', 'business_id']);
            $table->index(['business_id', 'article_id']);
        });

        Schema::table('articles', function (Blueprint $table) {
            $table->boolean('is_promotion')->default(false)->after('is_featured');
        });
    }

    public function down(): void
    {
        Schema::table('articles', fn (Blueprint $table) => $table->dropColumn('is_promotion'));
        Schema::dropIfExists('article_business');
    }
};
