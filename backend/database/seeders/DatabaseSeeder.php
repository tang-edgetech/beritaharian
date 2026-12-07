<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, IncidentTypeSeeder::class, MonetisationSeeder::class, WebsiteSeeder::class, MalayNamesSeeder::class, ChineseNamesSeeder::class, SubCategorySeeder::class]);

        // The primary account (username "super-admin"); see PrimaryAdminSeeder.
        $this->call(PrimaryAdminSeeder::class);

        // real starting content: Melaka places and news briefs (see the data folder)
        $this->call([MelakaListingsSeeder::class, MelakaNewsSeeder::class, SampleMarqueeSeeder::class]);
    }
}
