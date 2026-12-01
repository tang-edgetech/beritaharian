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
 * Simplified Chinese (马来西亚华语) names and descriptions for the starter rows made by NewsSeeder,
 * DirectorySeeder, IncidentTypeSeeder and MonetisationSeeder. Words follow docs/glossary-zh.md.
 *
 * Safe to run again: it only fills a Chinese text that is still empty, so translations written
 * in the admin are kept, and it never touches the English or the Bahasa Melayu.
 */
class ChineseNamesSeeder extends Seeder
{
    // slug => [name, description]
    private const CATEGORIES = [
        'local' => ['本地', '马六甲各地的大小事。'],
        'traffic' => ['交通与道路', '塞车、道路工程、封路和道路积水。'],
        'food' => ['美食', '新开的档口、老字号和美食活动。'],
        'events' => ['活动', '节庆、夜市和好去处。'],
        'business' => ['商业', '开业、结业和本地经济。'],
        'community' => ['社区', '人物、学校、乡村新闻和善举。'],
        'weather' => ['天气与警示', '下雨、烟霾、潮汐和官方警告。'],
    ];

    private const SECTORS = [
        'food-drink' => ['餐饮', '餐馆、小贩档口、咖啡馆和咖啡店。'],
        'stays' => ['住宿', '酒店、民宿和家庭寄宿。'],
        'things-to-do' => ['好去处', '博物馆、景点、公园和导览。'],
        'shops' => ['购物', '巴刹、纪念品店、杂货店和日常购物。'],
        'services' => ['服务', '修车厂、发廊、洗衣店、补习和维修。'],
        'health' => ['医疗保健', '诊所、药房和牙医。'],
    ];

    // The sectors' detail fields: slug => field key => [label, unit?, options?]. Options left out stay as they are (e.g. "RM").
    private const SECTOR_FIELDS = [
        'food-drink' => [
            'halal' => ['label' => '清真'],
            'cuisine' => ['label' => '菜系', 'options' => [
                'Malay' => '马来', 'Chinese' => '中式', 'Nyonya' => '娘惹', 'Indian' => '印度', 'Portuguese' => '葡萄牙',
                'Western' => '西式', 'Seafood' => '海鲜', 'Desserts' => '甜品', 'Vegetarian' => '素食',
            ]],
            'price_range' => ['label' => '价位'],
            'air_conditioned' => ['label' => '有冷气'],
            'seats' => ['label' => '座位'],
        ],
        'stays' => [
            'type' => ['label' => '类型', 'options' => [
                'Hotel' => '酒店', 'Guesthouse' => '民宿', 'Homestay' => '家庭寄宿', 'Resort' => '度假村', 'Hostel' => '背包旅舍',
            ]],
            'star_rating' => ['label' => '星级', 'unit' => '星'],
            'rooms' => ['label' => '房间数'],
            'free_parking' => ['label' => '免费停车'],
            'swimming_pool' => ['label' => '游泳池'],
        ],
        'things-to-do' => [
            'entry' => ['label' => '门票', 'options' => ['Free' => '免费', 'Paid' => '收费']],
            'good_for_kids' => ['label' => '适合儿童'],
            'wheelchair_access' => ['label' => '轮椅通道'],
        ],
        'shops' => [
            'what_they_sell' => ['label' => '售卖商品', 'options' => [
                'Souvenirs' => '纪念品', 'Groceries' => '杂货', 'Clothing' => '服装', 'Electronics' => '电器',
                'Hardware' => '五金', 'Books' => '书籍', 'Local produce' => '本地土产',
            ]],
            'accepts_e_wallet' => ['label' => '接受电子钱包'],
        ],
        'services' => [
            'service' => ['label' => '服务项目', 'options' => [
                'Car & motorcycle' => '汽车和摩哆', 'Hair & beauty' => '美发美容', 'Laundry' => '洗衣',
                'Repairs' => '维修', 'Tuition' => '补习', 'Printing' => '印刷', 'Other' => '其他',
            ]],
            'home_visits' => ['label' => '上门服务'],
        ],
        'health' => [
            'kind' => ['label' => '类型', 'options' => [
                'Clinic' => '诊所', 'Pharmacy' => '药房', 'Dentist' => '牙医', 'Hospital' => '医院', 'Physiotherapy' => '物理治疗',
            ]],
            'walk_ins_welcome' => ['label' => '无需预约'],
            'panel_insurance' => ['label' => '保险合作诊所'],
        ],
    ];

    private const INCIDENT_TYPES = [
        'flood' => ['水灾', '道路或住家淹水、河水上涨、闪电水灾。'],
        'accident' => ['交通意外', '车祸和阻塞道路的车辆。'],
        'fire' => ['火灾或浓烟', '火灾、露天焚烧和浓烟。'],
        'road-hazard' => ['道路隐患', '路面坑洞、倒树、漏油、沟渠盖不见了。'],
        'streetlight' => ['路灯或交通灯', '不亮、闪烁或损坏的灯。'],
        'drain' => ['沟渠堵塞', '堵塞、满溢或发出臭味的沟渠。'],
        'rubbish' => ['非法丢垃圾', '丢在路边、河边或空地的垃圾。'],
        'safety' => ['治安问题', '偷窃、闯入或任何让人感到不安全的事。紧急情况请先拨打999。'],
        'animals' => ['流浪或受伤动物', '受伤、具攻击性或阻塞道路的动物。'],
        'other' => ['其他', '社区应该知道的其他事情。'],
    ];

    private const PLANS = [
        'free' => ['免费', '每个商家都有：资料、营业时间、地图、评价和业者回复。'],
        'basic' => ['基本', '更多照片和「支持商家」标志。'],
        'pro' => ['专业', '基本配套的一切、页面浏览统计和推广九折优惠。'],
        'premium' => ['高级', '专业配套的一切、最多照片和推广七五折优惠。'],
    ];

    private const AD_SLOTS = [
        'home_top' => ['首页：赞助商家', '首页上的「赞助内容」卡片。'],
        'sector_top' => ['去处类别顶部', '在某个类别（例如餐饮）列表上方的「赞助内容」卡片。'],
        'area_top' => ['地区顶部', '在某个地区（例如鸡场街）商家列表上方的「赞助内容」卡片。'],
        'shoutout_strip' => ['赞助推介', '在首页和「去处」推介栏里的一行文字，例如开业或促销。'],
    ];

    // Only the areas locals commonly call by a Chinese name; the rest keep their Malay name.
    private const AREAS = [
        'melaka-tengah' => '马六甲市区',
        'alor-gajah' => '亚罗牙也',
        'jasin' => '野新',
        'jonker-street' => '鸡场街',
        'ayer-keroh' => '爱极乐',
        'klebang' => '克里邦',
        'bukit-baru' => '武吉峇鲁',
        'batu-berendam' => '峇都安南',
        'masjid-tanah' => '马接丹那',
        'durian-tunggal' => '榴梿洞葛',
        'alor-gajah-town' => '亚罗牙也市区',
        'jasin-town' => '野新市区',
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

    /** Chinese for the sectors' detail labels and choices that are still empty. */
    private function fillSectorFields(): void
    {
        foreach (Sector::query()->whereIn('slug', array_keys(self::SECTOR_FIELDS))->get() as $sector) {
            if (DetailSchema::fillMissingTranslations($sector, 'zh', self::SECTOR_FIELDS[$sector->slug])) {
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
        if (trim((string) $row->getTranslation($field, 'zh', false)) !== '') {
            return false;
        }
        $row->setTranslation($field, 'zh', $text);

        return true;
    }
}
