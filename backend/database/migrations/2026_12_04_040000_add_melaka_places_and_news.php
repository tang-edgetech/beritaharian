<?php

use App\Models\Directory\Sector;
use Database\Seeders\MelakaListingsSeeder;
use Database\Seeders\MelakaNewsSeeder;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Role;

/*
| Real starting content for the public site: Melaka food and drink places, businesses around Melaka Raya,
| and short Melaka news briefs that credit and link the original reports. See the two seeders and
| database/seeders/data/*.json. Anything already there (same web address) is left alone.
*/
return new class extends Migration
{
    public function up(): void
    {
        // a brand-new database gets these from DatabaseSeeder instead, once roles and categories exist
        if (! Role::where('name', 'journalist')->exists() || ! Sector::exists()) {
            return;
        }
        (new MelakaListingsSeeder)->run();
        (new MelakaNewsSeeder)->run();
    }

    public function down(): void
    {
        // kept: staff may have edited them, and owners may have claimed places
    }
};
