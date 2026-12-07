<?php

use Database\Seeders\SubCategorySeeder;
use Illuminate\Database\Migrations\Migration;

/*
| More everyday needs for the Business finder: gates and grilles, home security, locksmiths, pest control,
| renovation, and accessories shops (car & bike, home & living, outdoor & hobby, fashion, lifestyle & gifts).
| Only adds the ones that are missing; admin edits are never overwritten.
*/
return new class extends Migration
{
    public function up(): void
    {
        (new SubCategorySeeder)->run();
    }

    public function down(): void
    {
        // kept: places may already use them
    }
};
