<?php

use Database\Seeders\SubCategorySeeder;
use Illuminate\Database\Migrations\Migration;

/*
| Sectors are now shown as "categories", with one level of sub-categories (Bakery under Food & drink,
| Plumber under Services) for the yellow-pages search. This adds the everyday ones in EN/BM/中文 where
| the starter main categories exist, and refreshes place search text. Admin edits are never overwritten.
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
