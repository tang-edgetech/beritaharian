<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\Events\Event;
use App\Models\Media;
use App\Models\Site\Popup;
use App\Services\MediaService;
use App\Support\RichText;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;

/**
 * Made-up New Year's Eve 2027 events and a landing popup, to show how Events and Landing Popups look when filled in.
 * For local and demo sites only. Safe to run again: anything already there is left alone.
 * Remove them in Admin › Events and Admin › Landing Popups.
 */
class SampleNewYearSeeder extends Seeder
{
    private const NOTE = '<p><em>This is a sample event made to show how the page looks. It is not a real event.</em></p>';

    private const EVENTS = [
        [
            'picture' => 'countdown',
            'title' => ['en' => 'Melaka River Countdown 2027', 'ms' => 'Kira Detik 2027 di Sungai Melaka', 'zh' => '2027 马六甲河畔跨年倒数'],
            'excerpt' => [
                'en' => 'Fireworks over the river, lantern-lit boats and live music. Come early for a good spot by the water.',
                'ms' => 'Bunga api di atas sungai, bot berlampu tanglung dan muzik langsung. Datang awal untuk tempat terbaik di tepi air.',
                'zh' => '河上烟花、灯笼游船和现场音乐。早点到，占个河边好位置。',
            ],
            'body' => '<p>Say goodbye to 2026 where Melaka began: on the river. The evening builds from street performers at sunset to a full sky of fireworks at midnight.</p><h2>What to expect</h2><ul><li><strong>8:00 pm</strong> Street performers and buskers along the riverwalk</li><li><strong>10:00 pm</strong> Lantern boat parade</li><li><strong>11:30 pm</strong> Live band and crowd singalong</li><li><strong>12:00 am</strong> Countdown and fireworks</li></ul><h2>Before you go</h2><p>Parking in town fills up early, so share a ride if you can. Bring water and a light raincoat.</p>',
            'kind' => 'festival', 'starts_at' => '2026-12-31 20:00', 'ends_at' => '2027-01-01 00:30', 'deadline_at' => null,
            'venue_name' => 'Melaka River Walk', 'latitude' => 2.1957, 'longitude' => 102.2484, 'area' => 'bandar-hilir', 'organiser_name' => 'Sample Riverside Committee',
            'price_type' => 'free', 'price_text' => null, 'cta_label' => 'info', 'is_featured' => true,
        ],
        [
            'picture' => 'market',
            'title' => ['en' => 'Last Supper of 2026 Street Food Night', 'ms' => 'Malam Makanan Jalanan Terakhir 2026', 'zh' => '2026 最后一餐街头美食夜'],
            'excerpt' => [
                'en' => 'Satay, cendol, putu piring and more under the lanterns. Eat your way into the new year.',
                'ms' => 'Satay, cendol, putu piring dan banyak lagi di bawah cahaya tanglung. Sambut tahun baharu sambil makan.',
                'zh' => '灯笼下的沙爹、煎蕊、putu piring 等美食，一路吃进新的一年。',
            ],
            'body' => '<p>One street, dozens of stalls and no diet until January. Bring an empty stomach and small change.</p><h2>Look out for</h2><ul><li>Satay grilled over charcoal</li><li>Cendol with thick gula Melaka</li><li>A family corner with games for the kids</li></ul><blockquote><p>Come hungry, leave in 2027.</p></blockquote>',
            'kind' => 'food', 'starts_at' => '2026-12-31 17:00', 'ends_at' => '2027-01-01 01:00', 'deadline_at' => null,
            'venue_name' => 'Jonker Street', 'latitude' => 2.1953, 'longitude' => 102.2466, 'area' => 'jonker-street', 'organiser_name' => 'Sample Hawkers Club',
            'price_type' => 'free', 'price_text' => null, 'cta_label' => 'info', 'is_featured' => false,
        ],
        [
            'picture' => 'concert',
            'title' => ['en' => 'New Year’s Eve Live: Six Bands, One Stage', 'ms' => 'Konsert Malam Tahun Baharu: Enam Kumpulan, Satu Pentas', 'zh' => '跨年演唱会：六支乐队同台'],
            'excerpt' => [
                'en' => 'Six local bands play right through to midnight. Early tickets close the day before.',
                'ms' => 'Enam kumpulan tempatan beraksi hingga tengah malam. Tiket awal ditutup sehari sebelumnya.',
                'zh' => '六支本地乐队一路唱到午夜。早鸟票在前一天截止。',
            ],
            'body' => '<p>From keroncong to indie rock, six local acts share one big stage for the last night of the year.</p><h2>Tickets</h2><ul><li>Early ticket: RM 35</li><li>At the door: RM 50, if there are any left</li></ul><p>Doors open at 6:30 pm. The first band starts at 7:30 pm.</p>',
            'kind' => 'music', 'starts_at' => '2026-12-31 19:30', 'ends_at' => '2027-01-01 00:45', 'deadline_at' => '2026-12-30 23:59',
            'venue_name' => 'Open-air stage, Ayer Keroh', 'latitude' => 2.2716, 'longitude' => 102.2856, 'area' => 'ayer-keroh', 'organiser_name' => 'Sample Live Nights',
            'price_type' => 'paid', 'price_text' => 'From RM 35', 'cta_label' => 'tickets', 'is_featured' => true,
        ],
        [
            'picture' => 'sunrise',
            'title' => ['en' => 'First Sunrise Fun Run 2027', 'ms' => 'Larian Santai Matahari Terbit Pertama 2027', 'zh' => '2027 第一道曙光欢乐跑'],
            'excerpt' => [
                'en' => 'Start the year with an easy 5 km by the sea, then nasi lemak for every finisher.',
                'ms' => 'Mulakan tahun dengan larian santai 5 km di tepi laut, kemudian nasi lemak untuk semua peserta.',
                'zh' => '新年第一天在海边轻松跑 5 公里，完赛者都有椰浆饭。',
            ],
            'body' => '<p>No stopwatch and no pressure. Walk it, jog it or push a pram: just be there when the sun comes up.</p><h2>On the day</h2><ul><li><strong>6:15 am</strong> Collect your number</li><li><strong>7:00 am</strong> Start</li><li><strong>8:30 am</strong> Breakfast and lucky draw</li></ul><p>Money left over goes to a beach clean-up.</p>',
            'kind' => 'sports', 'starts_at' => '2027-01-01 07:00', 'ends_at' => '2027-01-01 10:00', 'deadline_at' => '2026-12-30 18:00',
            'venue_name' => 'Klebang Beach', 'latitude' => 2.2167, 'longitude' => 102.1939, 'area' => 'klebang', 'organiser_name' => 'Sample Runners Melaka',
            'price_type' => 'paid', 'price_text' => 'RM 20', 'cta_label' => 'register', 'is_featured' => false,
        ],
    ];

    public function run(MediaService $media): void
    {
        if (app()->isProduction()) {
            $this->command?->warn('Sample New Year events are not added to a live site.');

            return;
        }

        foreach (self::EVENTS as $row) {
            if (Event::where('title->en', $row['title']['en'])->exists()) {
                continue;
            }
            Event::create([
                ...collect($row)->except(['picture', 'body', 'area'])->all(),
                'slug' => Event::uniqueSlug($row['title']['en']),
                'body' => ['en' => RichText::clean(RichText::fromHtml($row['body'].self::NOTE), $media->baseUrl())],
                'area_id' => Area::where('slug', $row['area'])->value('id'),
                'cover_id' => $this->picture($media, $row['picture'], 'event', $row['title']['en'])->id,
                'cta_kind' => 'link',
                'cta_url' => 'https://example.com/',
                'status' => Event::PUBLISHED,
                'published_at' => now(),
            ]);
        }

        $name = 'Sample: New Year’s Eve 2027';
        if (Popup::where('name', $name)->exists()) {
            return;
        }
        Popup::create([
            'name' => $name,
            'title' => ['en' => 'Where Will You Be at Midnight?', 'ms' => 'Di Mana Anda Tengah Malam Nanti?', 'zh' => '跨年夜，你在哪里？'],
            'body' => [
                'en' => 'Fireworks, street food, live bands and a sunrise run. See what’s on in Melaka for New Year’s Eve.',
                'ms' => 'Bunga api, makanan jalanan, muzik langsung dan larian matahari terbit. Lihat acara Malam Tahun Baharu di Melaka.',
                'zh' => '烟花、街头美食、现场乐队和日出跑。看看马六甲的跨年活动。',
            ],
            'button_label' => ['en' => 'See New Year Events', 'ms' => 'Lihat Acara Tahun Baharu', 'zh' => '查看跨年活动'],
            'image_id' => $this->picture($media, 'popup', 'popup', '2027 with fireworks over Melaka shophouses')->id,
            'action_type' => 'link',
            'action_value' => '/events',
            'is_active' => true,
            'ends_at' => '2027-01-01 12:00',
            'priority' => 10,
            'settings' => [
                ...Popup::DEFAULTS,
                'background' => '#2a0f09',
                'text_color' => '#fff3dc',
                'button_color' => '#f0a81f',
                'button_text_color' => '#2a0f09',
                'radius' => 24,
                'overlay' => 70,
                'transition' => 'pop',
                'duration' => 450,
                'delay_seconds' => 2,
                'pages' => 'choose',
                'sections' => ['home', 'news'],
                'dont_show_again' => true,
            ],
        ]);
    }

    private function picture(MediaService $media, string $file, string $collection, string $alt): Media
    {
        $path = database_path("seeders/data/events/{$file}.webp");

        return $media->storeImage(new UploadedFile($path, "{$file}.webp", 'image/webp', null, true), $collection, null, ['alt' => $alt]);
    }
}
