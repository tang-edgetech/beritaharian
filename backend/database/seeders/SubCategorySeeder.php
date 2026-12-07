<?php

namespace Database\Seeders;

use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Services\Directory\BusinessService;
use Illuminate\Database\Seeder;

/**
 * Everyday sub-categories people search for (Plumber, Bakery, Cafe...), in English, Bahasa Melayu and Chinese,
 * under the starter main categories. Safe to run again: existing ones are kept, so admin edits are not overwritten.
 * A main category that doesn't exist (or was renamed) is skipped.
 */
class SubCategorySeeder extends Seeder
{
    /** main category slug => [slug => [English, Bahasa Melayu, Chinese, icon]] */
    public const SUB_CATEGORIES = [
        'food-drink' => [
            'restaurant' => ['Restaurant', 'Restoran', '餐馆', 'chef-hat'],
            'cafe' => ['Cafe', 'Kafe', '咖啡馆', 'coffee'],
            'bakery' => ['Bakery', 'Kedai roti & kek', '面包糕点店', 'croissant'],
            'buffet-catering' => ['Buffet & catering', 'Bufet & katering', '自助餐与到会', 'soup'],
            'hawker-food' => ['Hawker & street food', 'Gerai penjaja', '小贩美食', 'utensils'],
            'desserts-drinks' => ['Desserts & drinks', 'Pencuci mulut & minuman', '甜品与饮料', 'cake-slice'],
        ],
        'stays' => [
            'hotel' => ['Hotel', 'Hotel', '酒店', 'bed-double'],
            'homestay' => ['Homestay', 'Inap desa', '民宿', 'house'],
        ],
        'things-to-do' => [
            'museum' => ['Museum', 'Muzium', '博物馆', 'landmark'],
            'park' => ['Park', 'Taman', '公园', 'trees'],
            'gym-sports' => ['Gym & sports', 'Gim & sukan', '健身与运动', 'dumbbell'],
        ],
        'shops' => [
            'bookstore' => ['Bookstore', 'Kedai buku', '书店', 'book-open'],
            'grocery' => ['Grocery & mini market', 'Kedai runcit', '杂货店', 'shopping-basket'],
            'hardware' => ['Hardware', 'Kedai perkakasan', '五金店', 'hammer'],
            'phones-electronics' => ['Phones & electronics', 'Telefon & elektronik', '手机与电器', 'smartphone'],
            'clothing' => ['Clothing', 'Pakaian', '服装店', 'shirt'],
            'vehicle-accessories' => ['Car & bike accessories', 'Aksesori kereta & motosikal', '汽车与摩托配件', 'car-front'],
            'home-living' => ['Home & living', 'Kelengkapan rumah', '家居生活', 'sofa'],
            'outdoor-hobby' => ['Outdoor & hobby', 'Aktiviti luar & hobi', '户外与爱好', 'tent'],
            'fashion-accessories' => ['Fashion accessories', 'Aksesori fesyen', '时尚配饰', 'watch'],
            'lifestyle-gifts' => ['Lifestyle & gifts', 'Gaya hidup & hadiah', '生活精品与礼品', 'gift'],
        ],
        'services' => [
            'plumber' => ['Plumber', 'Tukang paip', '水喉匠', 'wrench'],
            'electrician' => ['Electrician', 'Juruelektrik', '电工', 'zap'],
            'aircon-service' => ['Aircon service', 'Servis penghawa dingin', '冷气维修', 'air-vent'],
            'car-workshop' => ['Car workshop', 'Bengkel kereta', '修车厂', 'car'],
            'cleaning' => ['Cleaning', 'Perkhidmatan pembersihan', '清洁服务', 'sparkles'],
            'laundry' => ['Laundry', 'Dobi', '洗衣店', 'washing-machine'],
            'hair-beauty' => ['Hair & beauty', 'Rambut & kecantikan', '美发美容', 'scissors'],
            'tuition' => ['Tuition', 'Tuisyen', '补习中心', 'graduation-cap'],
            'printing' => ['Printing', 'Percetakan', '印刷', 'printer'],
            'gates-windows' => ['Gates, grilles & windows', 'Pintu pagar, gril & tingkap', '铁门、铁花与窗户', 'door-open'],
            'home-security' => ['Home security & CCTV', 'Keselamatan rumah & CCTV', '家居安防与闭路电视', 'cctv'],
            'locksmith' => ['Locksmith', 'Tukang kunci', '锁匠', 'key-round'],
            'pest-control' => ['Pest control', 'Kawalan makhluk perosak', '除虫服务', 'bug'],
            'renovation' => ['Renovation & contractors', 'Pengubahsuaian & kontraktor', '装修与承包商', 'paint-roller'],
        ],
        'health' => [
            'clinic' => ['Clinic', 'Klinik', '诊所', 'stethoscope'],
            'pharmacy' => ['Pharmacy', 'Farmasi', '药房', 'pill'],
            'dentist' => ['Dentist', 'Klinik pergigian', '牙医', 'smile'],
            'vet' => ['Vet', 'Klinik haiwan', '兽医', 'paw-print'],
        ],
    ];

    public function run(): void
    {
        foreach (self::SUB_CATEGORIES as $parentSlug => $children) {
            $parent = Sector::where('slug', $parentSlug)->whereNull('parent_id')->first();
            if (! $parent) {
                continue;
            }
            $position = 0;
            foreach ($children as $slug => [$en, $ms, $zh, $icon]) {
                Sector::firstOrCreate(['slug' => $slug], [
                    'parent_id' => $parent->id,
                    'name' => ['en' => $en, 'ms' => $ms, 'zh' => $zh],
                    'description' => ['en' => ''],
                    'icon' => $icon,
                    'color' => $parent->color,
                    'attribute_schema' => [],
                    'is_active' => true,
                    'position' => $position++,
                ]);
            }
        }

        // search now also matches category names in every language
        $service = app(BusinessService::class);
        Business::withTrashed()->with(['sector.parent', 'locations.area'])->chunkById(200, fn ($chunk) => $chunk->each(fn (Business $b) => $service->refreshSearchText($b)));
    }
}
