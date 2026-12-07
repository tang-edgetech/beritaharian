<?php

namespace Database\Seeders;

use App\Models\Site\MarqueeItem;
use Illuminate\Database\Seeder;

/**
 * A few starter marquee lines so the strip under the header has something to show.
 * Staff edit or switch them off in Admin › Marquee. Runs once: skipped when any line exists.
 */
class SampleMarqueeSeeder extends Seeder
{
    private const LINES = [
        ['notice', 'Check road closures and floods near you before heading out', 'Semak penutupan jalan dan banjir berhampiran sebelum keluar', '出门前先查看附近的封路和水灾情况', 'link', '/alerts'],
        ['hot_deal', 'Local shops and stalls: list your business free on Cendol Satay', 'Kedai dan gerai tempatan: senaraikan perniagaan anda secara percuma', '本地商店与摊位：免费在 Cendol Satay 刊登您的商家', 'link', '/business'],
        ['limited_offer', 'Promote your event on the Events page for a set period. Ask us how', 'Promosikan acara anda di halaman Acara untuk tempoh tertentu. Tanya kami', '在活动版面限时推广您的活动，欢迎咨询', 'link', '/about#contact'],
        ['notice', 'Seen something on your street? Report it and we will check it', 'Nampak sesuatu di jalan anda? Laporkan dan kami akan menyemaknya', '在您的街道看到状况？报告给我们，我们会核实', 'link', '/report'],
    ];

    public function run(): void
    {
        if (MarqueeItem::exists()) {
            return;
        }

        foreach (self::LINES as $i => [$kind, $en, $ms, $zh, $action, $value]) {
            MarqueeItem::create([
                'kind' => $kind,
                'text' => ['en' => $en, 'ms' => $ms, 'zh' => $zh],
                'action_type' => $action,
                'action_value' => $value,
                'position' => $i + 1,
            ]);
        }
    }
}
