<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Readers reacting to a public alert: one "what I see now" answer each (still there, getting worse,
| no longer there) and an "agree" mark. One row per reader per alert; changing your answer replaces it.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('incident_reactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('incident_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 16)->nullable()->index(); // still_there|getting_worse|cleared
            $table->timestamp('status_at')->nullable();
            $table->boolean('agreed')->default(false)->index();
            $table->timestamps();
            $table->unique(['incident_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('incident_reactions');
    }
};
