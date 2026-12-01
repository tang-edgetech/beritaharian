<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\Billing\AdSlot;
use App\Models\Billing\Plan;
use App\Models\Civic\IncidentType;
use App\Models\Directory\Sector;
use App\Models\News\Category;
use App\Services\Directory\DetailSchema;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;

/**
 * Bahasa Melayu names and descriptions for the starter rows made by NewsSeeder, DirectorySeeder,
 * IncidentTypeSeeder and MonetisationSeeder. Words follow docs/glossary-ms.md.
 *
 * Safe to run again: it only fills a Bahasa Melayu text that is still empty, so translations
 * written in the admin are kept, and it never touches the English.
 */
class MalayNamesSeeder extends Seeder
{
    // slug => [name, description]
    private const CATEGORIES = [
        'local' => ['Tempatan', 'Apa yang berlaku di sekitar Melaka.'],
        'traffic' => ['Trafik & jalan raya', 'Kesesakan, kerja jalan, penutupan jalan dan banjir di jalan raya.'],
        'food' => ['Makanan', 'Gerai baharu, kegemaran lama dan acara makanan.'],
        'events' => ['Acara', 'Perayaan, pasar malam dan aktiviti menarik.'],
        'business' => ['Perniagaan', 'Pembukaan, penutupan dan ekonomi setempat.'],
        'community' => ['Komuniti', 'Orang ramai, sekolah, berita kampung dan amal kebajikan.'],
        'weather' => ['Cuaca & amaran', 'Hujan, jerebu, air pasang dan amaran rasmi.'],
    ];

    private const SECTORS = [
        'food-drink' => ['Makanan & minuman', 'Restoran, gerai penjaja, kafe dan kopitiam.'],
        'stays' => ['Penginapan', 'Hotel, rumah tumpangan dan homestay.'],
        'things-to-do' => ['Aktiviti menarik', 'Muzium, tarikan, taman dan lawatan.'],
        'shops' => ['Kedai', 'Pasar, kedai cenderamata, barangan runcit dan keperluan harian.'],
        'services' => ['Perkhidmatan', 'Bengkel, salun, dobi, tuisyen dan baik pulih.'],
        'health' => ['Kesihatan', 'Klinik, farmasi dan doktor gigi.'],
    ];

    // The sectors' detail fields: slug => field key => [label, unit?, options?]. Options left out stay in English.
    private const SECTOR_FIELDS = [
        'food-drink' => [
            'halal' => ['label' => 'Halal'],
            'cuisine' => ['label' => 'Masakan', 'options' => [
                'Malay' => 'Melayu', 'Chinese' => 'Cina', 'Indian' => 'India', 'Portuguese' => 'Portugis',
                'Western' => 'Barat', 'Seafood' => 'Makanan laut', 'Desserts' => 'Pencuci mulut',
            ]],
            'price_range' => ['label' => 'Julat harga'],
            'air_conditioned' => ['label' => 'Berhawa dingin'],
            'seats' => ['label' => 'Tempat duduk'],
        ],
        'stays' => [
            'type' => ['label' => 'Jenis', 'options' => ['Guesthouse' => 'Rumah tumpangan']],
            'star_rating' => ['label' => 'Penarafan bintang', 'unit' => 'bintang'],
            'rooms' => ['label' => 'Bilik'],
            'free_parking' => ['label' => 'Tempat letak kereta percuma'],
            'swimming_pool' => ['label' => 'Kolam renang'],
        ],
        'things-to-do' => [
            'entry' => ['label' => 'Bayaran masuk', 'options' => ['Free' => 'Percuma', 'Paid' => 'Berbayar']],
            'good_for_kids' => ['label' => 'Sesuai untuk kanak-kanak'],
            'wheelchair_access' => ['label' => 'Akses kerusi roda'],
        ],
        'shops' => [
            'what_they_sell' => ['label' => 'Barangan dijual', 'options' => [
                'Souvenirs' => 'Cenderamata', 'Groceries' => 'Barangan runcit', 'Clothing' => 'Pakaian', 'Electronics' => 'Elektronik',
                'Hardware' => 'Perkakasan', 'Books' => 'Buku', 'Local produce' => 'Hasil tempatan',
            ]],
            'accepts_e_wallet' => ['label' => 'Terima e-dompet'],
        ],
        'services' => [
            'service' => ['label' => 'Perkhidmatan', 'options' => [
                'Car & motorcycle' => 'Kereta & motosikal', 'Hair & beauty' => 'Rambut & kecantikan', 'Laundry' => 'Dobi',
                'Repairs' => 'Baik pulih', 'Tuition' => 'Tuisyen', 'Printing' => 'Percetakan', 'Other' => 'Lain-lain',
            ]],
            'home_visits' => ['label' => 'Datang ke rumah'],
        ],
        'health' => [
            'kind' => ['label' => 'Jenis', 'options' => [
                'Clinic' => 'Klinik', 'Pharmacy' => 'Farmasi', 'Dentist' => 'Doktor gigi', 'Physiotherapy' => 'Fisioterapi',
            ]],
            'walk_ins_welcome' => ['label' => 'Boleh datang tanpa temu janji'],
            'panel_insurance' => ['label' => 'Panel insurans'],
        ],
    ];

    private const INCIDENT_TYPES = [
        'flood' => ['Banjir', 'Jalan atau rumah ditenggelami air, paras sungai naik, banjir kilat.'],
        'accident' => ['Kemalangan jalan raya', 'Perlanggaran dan kenderaan yang menghalang jalan.'],
        'fire' => ['Kebakaran atau asap', 'Kebakaran, pembakaran terbuka dan asap tebal.'],
        'road-hazard' => ['Bahaya jalan raya', 'Jalan berlubang, pokok tumbang, tumpahan minyak, penutup longkang hilang.'],
        'streetlight' => ['Lampu jalan atau lampu isyarat', 'Lampu yang padam, berkelip atau rosak.'],
        'drain' => ['Longkang tersumbat', 'Longkang yang tersumbat, melimpah atau berbau.'],
        'rubbish' => ['Pembuangan sampah haram', 'Sampah yang dibuang di tepi jalan, sungai atau tanah kosong.'],
        'safety' => ['Isu keselamatan', 'Kecurian, pecah masuk atau apa-apa yang terasa tidak selamat. Jika kecemasan, hubungi 999 dahulu.'],
        'animals' => ['Haiwan liar atau cedera', 'Haiwan yang cedera, agresif atau menghalang jalan.'],
        'other' => ['Lain-lain', 'Apa-apa lagi yang perlu diketahui oleh komuniti.'],
    ];

    private const PLANS = [
        'free' => ['Percuma', 'Setiap senarai tempat: butiran, waktu operasi, peta, ulasan dan balasan pemilik.'],
        'basic' => ['Asas', 'Lebih banyak foto dan lencana "Perniagaan penyokong".'],
        'pro' => ['Pro', 'Semua dalam Asas, statistik paparan halaman dan diskaun 10% untuk promosi.'],
        'premium' => ['Premium', 'Semua dalam Pro, foto paling banyak dan diskaun 25% untuk promosi.'],
    ];

    private const AD_SLOTS = [
        'home_top' => ['Halaman utama: tempat ditaja', 'Kad "Ditaja" di halaman utama.'],
        'sector_top' => ['Atas seksyen Tempat', 'Kad "Ditaja" di atas senarai dalam satu seksyen, contohnya Makanan & minuman.'],
        'area_top' => ['Atas kawasan', 'Kad "Ditaja" di atas senarai tempat dalam satu kawasan, contohnya Jalan Jonker.'],
        'shoutout_strip' => ['Hebahan', 'Satu baris teks dalam jalur hebahan di halaman utama dan Tempat, contohnya pembukaan atau promosi.'],
    ];

    // Only the areas whose Malay name is different from the English one; the rest are place names that stay as they are.
    private const AREAS = [
        'jonker-street' => 'Jalan Jonker',
        'alor-gajah-town' => 'Bandar Alor Gajah',
        'jasin-town' => 'Bandar Jasin',
    ];

    public function run(): void
    {
        $this->fill(Category::class, self::CATEGORIES);
        $this->fill(Sector::class, self::SECTORS);
        $this->fill(IncidentType::class, self::INCIDENT_TYPES);
        $this->fill(Plan::class, self::PLANS);
        $this->fill(AdSlot::class, self::AD_SLOTS);
        $this->fill(Area::class, array_map(fn (string $name) => [$name], self::AREAS));
        $this->fillSectorFields();
    }

    /** Bahasa Melayu for the sectors' detail labels and choices that are still empty. */
    private function fillSectorFields(): void
    {
        foreach (Sector::query()->whereIn('slug', array_keys(self::SECTOR_FIELDS))->get() as $sector) {
            if (DetailSchema::fillMissingTranslations($sector, 'ms', self::SECTOR_FIELDS[$sector->slug])) {
                $sector->save();
            }
        }
    }

    /** @param  class-string<Model>  $model  @param  array<string, array{0: string, 1?: string}>  $rows */
    private function fill(string $model, array $rows): void
    {
        $model::query()->whereIn('slug', array_keys($rows))->get()->each(function (Model $row) use ($rows) {
            [$name, $description] = $rows[$row->slug] + [1 => null];
            $changed = $this->fillField($row, 'name', $name);
            if ($description !== null) {
                $changed = $this->fillField($row, 'description', $description) || $changed;
            }
            if ($changed) {
                $row->save();
            }
        });
    }

    private function fillField(Model $row, string $field, string $text): bool
    {
        if (trim((string) $row->getTranslation($field, 'ms', false)) !== '') {
            return false;
        }
        $row->setTranslation($field, 'ms', $text);

        return true;
    }
}
