import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: (await getServerTitleCase())(t("Terms of use")),
    description: t("The rules for using Cendol Satay: accounts, reviews, reports, business plans and our stories."),
    alternates: alternatesFor(await getLang(), "/terms"),
  };
}

/*
  Plain-language terms, in English, Bahasa Melayu and Chinese. The three versions must say the same things: change them all together.
  Have ALL language versions reviewed by a lawyer before launch.
*/
export default async function TermsPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="terms-page"
      title={t("Terms of use")}
      lead={t("The ground rules for using Cendol Satay, in plain words.")}
      updated={t("7 December 2026")}
      current="/terms"
    >
      {lang === "ms" ? <TermsMs /> : lang === "zh" ? <TermsZh /> : <TermsEn />}
    </LegalPage>
  );
}

function TermsEn() {
  return (
    <>
      <p>By using this website or the Cendol Satay app you agree to these terms. If you don&apos;t agree, please don&apos;t use them.</p>

      <h2 id="accounts">Your Account</h2>
      <ul>
        <li>One account per person, with your real name and an email you use. You must be 13 or older.</li>
        <li>Keep your password to yourself. You are responsible for what is done with your account.</li>
        <li>We may suspend an account that breaks these terms, and we&apos;ll tell you why.</li>
      </ul>

      <h2 id="posting">What You Send Us</h2>
      <ul>
        <li>Reviews must be about a real visit and your own experience. No fake reviews, paid reviews, or reviews of your own business or a rival.</li>
        <li>
          Reports must be true as far as you know. Don&apos;t send anything you know is false; a false report to the police is an offence.
        </li>
        <li>No abuse, hate, threats, personal details of others, or anything illegal.</li>
        <li>
          Only send photos and files you took or have the right to share. You keep ownership; you let us show reviews and photos on Cendol Satay and use
          reports as our <Link href="/standards#reports">standards</Link> describe.
        </li>
        <li>We can hold, edit out personal details from, or remove anything that breaks these rules.</li>
      </ul>

      <h2 id="businesses">Businesses</h2>
      <ul>
        <li>Claim only a business you own or manage. We check claims and may ask for an SSM certificate.</li>
        <li>Owners can reply to reviews but can&apos;t delete them. Keep replies polite.</li>
        <li>
          Plans and sponsored spots are billed by invoice. They start when payment is confirmed. Unpaid renewals keep their extras for 7 days, then the
          listing goes back to the free plan.
        </li>
        <li>Sponsored spots are always labelled. We can turn down any booking.</li>
      </ul>

      <h2 id="content">Our Stories and Pictures</h2>
      <p>
        Stories, photos and the site&apos;s design belong to Cendol Satay or the people who license them to us. Share links freely; please don&apos;t copy
        whole stories or photos without asking. Map data is © OpenStreetMap contributors.
      </p>

      <h2 id="limits">Limits</h2>
      <p>
        We work hard to be accurate, but news changes and places change their hours. Alerts are for information only:{" "}
        <strong>in an emergency, call 999</strong>. We aren&apos;t responsible for losses from relying on the site, as far as the law allows.
      </p>

      <h2 id="respect">Respect Other Users</h2>
      <ul>
        <li>Treat other readers, reviewers, business owners and our team with respect, online and offline.</li>
        <li>
          No harassment, bullying or stalking. No doxxing: never post or hunt for someone&apos;s home address, phone number, ID or other private details.
        </li>
        <li>Don&apos;t pretend to be another person, a business or our staff, and don&apos;t use someone else&apos;s account.</li>
        <li>We can remove content and suspend or close accounts that do these things, and report serious cases to the police.</li>
      </ul>

      <h2 id="own-risk">Use at Your Own Risk</h2>
      <p>
        Reviews, photos, replies and reports are written by users, not by us, and show their own views. Business listings, opening hours, prices, offers and
        links to other websites come from businesses and other third parties. We check what we can, but we give no promise or warranty that any of it is
        accurate, complete or up to date, and the site is provided &ldquo;as is&rdquo;. Please check important details with the business or the
        authorities before you rely on them.
      </p>

      <h2 id="liability">Limitation of Liability</h2>
      <p>
        To the fullest extent allowed by Malaysian law, Cendol Satay, the company that runs it, and its developers, administrators and staff are not
        liable for any loss or damage that comes from using the site or the app, from content posted by users, from businesses or other third parties,
        or from the site being unavailable. Nothing in these terms removes any right you have that the law says cannot be removed.
      </p>

      <h2 id="indemnity">Your Responsibility for What You Post</h2>
      <p>
        You are responsible for what you post and how you use the site. If someone makes a claim against Cendol Satay, the company that runs it, or its
        developers, administrators or staff because of content you posted or because you broke these terms or the law, you agree to cover the losses,
        costs and reasonable legal fees that result, to the extent the law allows.
      </p>

      <h2 id="personal-data">Your Personal Data</h2>
      <p>
        We never sell, rent or trade your personal information to any party. Our <Link href="/privacy">privacy notice</Link> explains what we keep, why,
        and how we protect it.
      </p>

      <h2 id="changes">Changes and the Law</h2>
      <p>
        We may update these terms; the date at the top shows the latest version, and we&apos;ll email you about important changes. These terms are under
        the laws of Malaysia.
      </p>
    </>
  );
}

function TermsMs() {
  return (
    <>
      <p>
        Dengan menggunakan laman web ini atau aplikasi Cendol Satay, anda bersetuju dengan terma ini. Jika anda tidak bersetuju, sila jangan
        menggunakannya.
      </p>

      <h2 id="accounts">Akaun Anda</h2>
      <ul>
        <li>Satu akaun bagi setiap orang, dengan nama sebenar anda dan e-mel yang anda gunakan. Anda mesti berumur 13 tahun ke atas.</li>
        <li>Jangan kongsi kata laluan anda. Anda bertanggungjawab atas apa yang dilakukan dengan akaun anda.</li>
        <li>Kami boleh menggantung akaun yang melanggar terma ini, dan kami akan memberitahu anda sebabnya.</li>
      </ul>

      <h2 id="posting">Apa yang Anda Hantar kepada Kami</h2>
      <ul>
        <li>
          Ulasan mesti tentang lawatan sebenar dan pengalaman anda sendiri. Tiada ulasan palsu, ulasan berbayar, atau ulasan tentang perniagaan anda sendiri
          atau pesaing.
        </li>
        <li>
          Laporan mesti benar setakat yang anda tahu. Jangan hantar apa-apa yang anda tahu palsu; membuat laporan palsu kepada polis ialah satu kesalahan.
        </li>
        <li>Tiada penderaan, kebencian, ugutan, butiran peribadi orang lain, atau apa-apa yang menyalahi undang-undang.</li>
        <li>
          Hantar hanya foto dan fail yang anda ambil sendiri atau yang anda berhak kongsi. Hak milik kekal pada anda; anda membenarkan kami memaparkan ulasan
          dan foto di Cendol Satay dan menggunakan laporan seperti yang diterangkan dalam <Link href="/standards#reports">piawaian</Link> kami.
        </li>
        <li>Kami boleh menahan, membuang butiran peribadi daripada, atau mengeluarkan apa-apa yang melanggar peraturan ini.</li>
      </ul>

      <h2 id="businesses">Perniagaan</h2>
      <ul>
        <li>Tuntut hanya perniagaan yang anda miliki atau uruskan. Kami menyemak tuntutan dan mungkin meminta sijil SSM.</li>
        <li>Pemilik boleh membalas ulasan tetapi tidak boleh memadamnya. Balas dengan sopan.</li>
        <li>
          Pelan dan ruang ditaja dibilkan melalui invois. Ia bermula apabila pembayaran disahkan. Pembaharuan yang belum dibayar mengekalkan kelebihannya
          selama 7 hari, kemudian senarai perniagaan kembali ke pelan percuma.
        </li>
        <li>Ruang ditaja sentiasa dilabel. Kami boleh menolak mana-mana tempahan.</li>
      </ul>

      <h2 id="content">Berita dan Gambar Kami</h2>
      <p>
        Berita, foto dan reka bentuk laman ini milik Cendol Satay atau pihak yang melesenkannya kepada kami. Kongsi pautan dengan bebas; sila jangan salin
        keseluruhan berita atau foto tanpa meminta kebenaran. Data peta © penyumbang OpenStreetMap.
      </p>

      <h2 id="limits">Had Tanggungjawab</h2>
      <p>
        Kami berusaha sedaya upaya untuk tepat, tetapi berita berubah dan tempat menukar waktu operasi mereka. Amaran adalah untuk makluman sahaja:{" "}
        <strong>dalam kecemasan, hubungi 999</strong>. Kami tidak bertanggungjawab atas kerugian akibat bergantung pada laman ini, setakat yang dibenarkan
        oleh undang-undang.
      </p>

      <h2 id="respect">Hormati Pengguna Lain</h2>
      <ul>
        <li>Layan pembaca, pengulas, pemilik perniagaan dan pasukan kami dengan hormat, dalam talian dan di luar talian.</li>
        <li>
          Tiada gangguan, buli atau intipan. Tiada doxxing: jangan sekali-kali menyiarkan atau mencari alamat rumah, nombor telefon, nombor pengenalan atau
          butiran peribadi lain seseorang.
        </li>
        <li>Jangan menyamar sebagai orang lain, sesebuah perniagaan atau kakitangan kami, dan jangan menggunakan akaun orang lain.</li>
        <li>
          Kami boleh membuang kandungan serta menggantung atau menutup akaun yang melakukan perkara ini, dan melaporkan kes yang serius kepada polis.
        </li>
      </ul>

      <h2 id="own-risk">Gunakan atas Risiko Sendiri</h2>
      <p>
        Ulasan, foto, balasan dan laporan ditulis oleh pengguna, bukan oleh kami, dan menunjukkan pandangan mereka sendiri. Senarai perniagaan, waktu
        operasi, harga, tawaran dan pautan ke laman web lain datang daripada perniagaan dan pihak ketiga yang lain. Kami menyemak apa yang kami mampu,
        tetapi kami tidak memberikan sebarang janji atau waranti bahawa semuanya tepat, lengkap atau terkini, dan laman ini disediakan &ldquo;seadanya&rdquo;.
        Sila semak butiran penting dengan perniagaan atau pihak berkuasa sebelum anda bergantung padanya.
      </p>

      <h2 id="liability">Had Liabiliti</h2>
      <p>
        Setakat maksimum yang dibenarkan oleh undang-undang Malaysia, Cendol Satay, syarikat yang mengendalikannya, serta pembangun, pentadbir dan
        kakitangannya tidak bertanggungan atas sebarang kerugian atau kerosakan akibat penggunaan laman atau aplikasi ini, kandungan yang disiarkan oleh
        pengguna, perniagaan atau pihak ketiga lain, atau laman ini tidak dapat diakses. Tiada apa-apa dalam terma ini yang menghapuskan hak anda yang
        menurut undang-undang tidak boleh dihapuskan.
      </p>

      <h2 id="indemnity">Tanggungjawab Anda atas Apa yang Anda Siarkan</h2>
      <p>
        Anda bertanggungjawab atas apa yang anda siarkan dan cara anda menggunakan laman ini. Jika seseorang membuat tuntutan terhadap Cendol Satay,
        syarikat yang mengendalikannya, atau pembangun, pentadbir atau kakitangannya disebabkan kandungan yang anda siarkan atau kerana anda melanggar
        terma ini atau undang-undang, anda bersetuju menanggung kerugian, kos dan yuran guaman yang munasabah akibatnya, setakat yang dibenarkan oleh
        undang-undang.
      </p>

      <h2 id="personal-data">Data Peribadi Anda</h2>
      <p>
        Kami tidak sekali-kali menjual, menyewakan atau memperdagangkan maklumat peribadi anda kepada mana-mana pihak. <Link href="/privacy">Notis
        privasi</Link> kami menerangkan apa yang kami simpan, sebabnya, dan cara kami melindunginya.
      </p>

      <h2 id="changes">Perubahan dan Undang-Undang</h2>
      <p>
        Kami mungkin mengemas kini terma ini; tarikh di bahagian atas menunjukkan versi terkini, dan kami akan menghantar e-mel kepada anda tentang
        perubahan penting. Terma ini tertakluk kepada undang-undang Malaysia.
      </p>
    </>
  );
}

function TermsZh() {
  return (
    <>
      <p>使用本网站或 Cendol Satay 应用程序，即表示您同意这些条款。如果您不同意，请不要使用它们。</p>

      <h2 id="accounts">您的账户</h2>
      <ul>
        <li>每人只限一个账户，须使用您的真实姓名和您常用的电邮。您必须年满13岁。</li>
        <li>请保管好您的密码。您须为您账户上的一切行为负责。</li>
        <li>我们可能会暂停违反这些条款的账户，并会告诉您原因。</li>
      </ul>

      <h2 id="posting">您发给我们的内容</h2>
      <ul>
        <li>评价必须基于真实的到访和您本人的体验。不得发布虚假评价、收费评价，或评价您自己的商家或竞争对手。</li>
        <li>就您所知，报告内容必须属实。请不要发送您明知是虚假的内容；向警方作虚假报案是违法的。</li>
        <li>不得辱骂、散播仇恨、威胁、公开他人的个人资料，或发布任何违法内容。</li>
        <li>
          只上传您自己拍摄或有权分享的照片和文件。您保留拥有权；您允许我们在 Cendol Satay 上展示评价和照片，并按照我们的
          <Link href="/standards#reports">编辑准则</Link>所述使用报告。
        </li>
        <li>对于违反这些规则的任何内容，我们可以暂扣、删去其中的个人资料，或将其撤下。</li>
      </ul>

      <h2 id="businesses">商家</h2>
      <ul>
        <li>只可认领您拥有或管理的商家。我们会审核认领申请，并可能要求提供 SSM 证书。</li>
        <li>业者可以回复评价，但不能删除评价。回复时请保持礼貌。</li>
        <li>配套和赞助版位以发票收费，在确认付款后开始生效。未付款的续订会保留额外功能7天，之后商家资料会恢复为免费配套。</li>
        <li>赞助版位一律标明为赞助内容。我们可以拒绝任何预订。</li>
      </ul>

      <h2 id="content">我们的新闻和图片</h2>
      <p>
        新闻、照片和网站设计属于 Cendol Satay 或授权给我们的人。欢迎自由分享链接；未经询问，请不要复制整篇新闻或照片。地图资料 © OpenStreetMap 贡献者。
      </p>

      <h2 id="limits">责任限制</h2>
      <p>
        我们尽力做到准确，但新闻会有变化，商家也会更改营业时间。警示仅供参考：<strong>遇到紧急情况，请拨打999</strong>。在法律允许的范围内，我们不为因依赖本网站而造成的损失负责。
      </p>

      <h2 id="respect">尊重其他用户</h2>
      <ul>
        <li>无论在网上还是网下，都请尊重其他读者、评价者、业者和我们的团队。</li>
        <li>不得骚扰、欺凌或跟踪他人。不得「起底」：绝不可公开或搜寻他人的住址、电话号码、身份证号码或其他私人资料。</li>
        <li>不得冒充他人、商家或我们的职员，也不得使用别人的账户。</li>
        <li>对于有这些行为的用户，我们可以删除其内容、暂停或关闭其账户，并把严重个案报告警方。</li>
      </ul>

      <h2 id="own-risk">风险自负</h2>
      <p>
        评价、照片、回复和报告由用户撰写，并非出自我们，只代表他们自己的看法。商家资料、营业时间、价格、优惠以及其他网站的链接来自商家和其他第三方。我们会尽力核实，但不保证也不担保这些内容准确、完整或最新，本网站按「现状」提供。在依赖重要资料之前，请先向商家或有关当局确认。
      </p>

      <h2 id="liability">责任限制</h2>
      <p>
        在马来西亚法律允许的最大范围内，Cendol Satay、运营它的公司，以及其开发人员、管理员和职员，均不为因使用本网站或应用程序、用户发布的内容、商家或其他第三方，或网站无法使用而引起的任何损失或损害负责。本条款不会取消法律规定不可取消的任何权利。
      </p>

      <h2 id="indemnity">您须为自己发布的内容负责</h2>
      <p>
        您须为自己发布的内容以及使用本网站的方式负责。如果有人因您发布的内容，或因您违反这些条款或法律，而向 Cendol Satay、运营它的公司，或其开发人员、管理员或职员提出索赔，您同意在法律允许的范围内承担由此产生的损失、费用和合理的律师费。
      </p>

      <h2 id="personal-data">您的个人资料</h2>
      <p>
        我们绝不会把您的个人资料出售、出租或交换给任何一方。我们的<Link href="/privacy">隐私声明</Link>说明我们保存什么资料、原因，以及如何保护这些资料。
      </p>

      <h2 id="changes">更改与法律</h2>
      <p>我们可能会更新这些条款；页面顶部的日期显示最新版本，若有重要更改，我们会电邮通知您。这些条款受马来西亚法律管辖。</p>
    </>
  );
}
