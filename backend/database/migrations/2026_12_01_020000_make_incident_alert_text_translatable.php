<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The public alert title and summary can now be written in Bahasa Melayu as well as English.
 * They become translatable JSON ({"en": "...", "ms": "..."}); what is there now is kept as the English.
 */
return new class extends Migration
{
    private const FIELDS = ['public_title', 'public_summary'];

    public function up(): void
    {
        // text, so the longer JSON fits
        Schema::table('incidents', function (Blueprint $table) {
            $table->text('public_title')->nullable()->change();
            $table->text('public_summary')->nullable()->change();
        });

        $this->convert(function (?string $value): ?string {
            if ($value === null || $value === '') {
                return null;
            }
            $decoded = json_decode($value, true);
            if (is_array($decoded) && array_key_exists('en', $decoded)) {
                return $value; // already converted
            }

            return json_encode(['en' => $value], JSON_UNESCAPED_UNICODE);
        });
        // the columns stay text rather than json: public alert search uses LIKE, which is
        // case-sensitive on MySQL json columns. spatie/laravel-translatable works with either.
    }

    public function down(): void
    {
        // back to the English text only; Bahasa Melayu versions are dropped
        $this->convert(function (?string $value): ?string {
            if ($value === null || $value === '') {
                return null;
            }
            $decoded = json_decode($value, true);

            return is_array($decoded) ? ($decoded['en'] ?? null) : $value;
        });

        Schema::table('incidents', function (Blueprint $table) {
            $table->string('public_title', 150)->nullable()->change();
            $table->text('public_summary')->nullable()->change();
        });
    }

    private function convert(callable $map): void
    {
        DB::table('incidents')->select(['id', ...self::FIELDS])
            ->where(fn ($q) => $q->whereNotNull('public_title')->orWhereNotNull('public_summary'))
            ->orderBy('id')
            ->chunkById(500, function ($rows) use ($map) {
                foreach ($rows as $row) {
                    $changes = [];
                    foreach (self::FIELDS as $field) {
                        $changes[$field] = $map($row->{$field});
                    }
                    DB::table('incidents')->where('id', $row->id)->update($changes);
                }
            });
    }
};
