<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, IncidentTypeSeeder::class, MonetisationSeeder::class, MalayNamesSeeder::class, ChineseNamesSeeder::class]);

        // The primary account (username "super-admin"); see PrimaryAdminSeeder.
        $this->call(PrimaryAdminSeeder::class);
    }
}
