import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: (await getServerTitleCase())(t("Privacy notice")),
    description: t("What personal details Cendol Satay keeps, why, for how long, who sees them and how to get a copy or close your account."),
    alternates: alternatesFor(await getLang(), "/privacy"),
  };
}

/*
  Privacy notice under Malaysia's Personal Data Protection Act 2010.
  Keep it true to what the code does (retention periods, providers). The Act asks for the notice in
  Bahasa Melayu as well as English, so there are versions below in English, Bahasa Melayu and Chinese that must say the same things:
  change them all together. Have ALL language versions reviewed by a lawyer before launch.
*/
export default async function PrivacyPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="privacy-page"
      title={t("Privacy notice")}
      lead={t("What we keep about you, why, for how long, and how to get a copy or close your account.")}
      updated={t("7 December 2026")}
      current="/privacy"
    >
      {lang === "ms" ? <PrivacyMs /> : lang === "zh" ? <PrivacyZh /> : <PrivacyEn />}
    </LegalPage>
  );
}

function PrivacyEn() {
  return (
    <>
      <p>
        This notice is given under Malaysia&apos;s Personal Data Protection Act 2010. It covers this website and the Cendol Satay app. The company named
        under &ldquo;Contact us&rdquo; is responsible for your details.
      </p>

      <h2 id="what">What We Collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> name, email, and phone if you add it; your password (stored scrambled, never readable); two-step sign-in
          settings.
        </li>
        <li>
          <strong>Signing in:</strong> the date, your internet (IP) address and browser or phone type, so we can spot sign-ins that aren&apos;t you.
        </li>
        <li>
          <strong>Reviews:</strong> what you write, your photos, and either a check-in (your location at that moment) or a receipt photo.
        </li>
        <li id="reports">
          <strong>Community reports:</strong> the map pin, the time, what you write, the files you add (with the camera details inside them), your IP
          address, and messages with our verifiers.
        </li>
        <li>
          <strong>Businesses:</strong> claim documents such as an SSM certificate, the details you add to your listing, invoices and payment slips.
        </li>
        <li>
          <strong>The app:</strong> a notification token for your phone and which alerts you asked for.
        </li>
      </ul>
      <p>
        &ldquo;Near me&rdquo; uses your location only in your browser or phone to sort the list. It is not saved and never put in a link.
      </p>

      <h2 id="why">Why We Use It</h2>
      <ul>
        <li>To run your account, keep it secure and send the codes and emails you need.</li>
        <li>To check reviews, reports and claims before anything is shown.</li>
        <li>To bill businesses for plans and sponsored spots, and keep the records the law requires.</li>
        <li>To find and fix problems with the site and stop abuse.</li>
      </ul>
      <p>We don&apos;t sell your details, and we don&apos;t use advertising or tracking cookies.</p>

      <h2 id="public">What Other People Can See</h2>
      <p>
        Your reviews show with your name. On a community report you can choose to hide your name from the public. Public alerts use our own words and
        blurred photos, never your words, files or contact details. Our verifiers can always see who sent a report, so they can ask you about it.
      </p>

      <h2 id="sharing">Who Else Sees It</h2>
      <ul>
        <li>
          <strong>Police and authorities</strong>, when a report needs it and the law allows. Every handover is recorded with the officer&apos;s name and
          police report number.
        </li>
        <li>
          <strong>Services that run the site for us:</strong> our web host, our email provider, Cloudflare (the &ldquo;I am human&rdquo; check), Expo
          (app notifications), our error-reporting service (crash details without your name), and the map tile provider (OpenStreetMap), which sees your
          IP address when the map loads. Some of them store data outside Malaysia.
        </li>
      </ul>

      <h2 id="no-selling">We Never Sell Your Personal Information</h2>
      <p>
        We do not sell, rent or trade your personal information to anyone: not to advertisers, data brokers, other businesses or any other party, and not
        for money or anything else in return. The services listed above only handle your details to run the site for us, and may not use them for their
        own purposes. We only pass details to the police or authorities in the cases described above.
      </p>

      <h2 id="how-long">How Long We Keep It</h2>
      <ul>
        <li>Receipt photos from reviews: deleted 90 days after they are checked.</li>
        <li>Files from reports that are rejected or withdrawn: deleted after 180 days, unless they were handed to the police.</li>
        <li>Invoices and payment records: 7 years, as Malaysian tax law requires.</li>
        <li>Everything else: while your account is open. When you close it, your details are wiped straight away.</li>
        <li>Encrypted backups: wiped details disappear from them within about six months as old backups are deleted.</li>
      </ul>

      <h2 id="rights">Your Choices</h2>
      <ul>
        <li>
          <strong>See your details:</strong> download a copy any time from{" "}
          <Link href="/account/privacy">Account › Privacy and your data</Link>.
        </li>
        <li>
          <strong>Correct them:</strong> change your name, email and phone under <Link href="/account">Account</Link>.
        </li>
        <li>
          <strong>Close your account:</strong> also in Account › Privacy. Your details are wiped and your reviews come down. Reports our team is already
          handling stay with them, without your name.
        </li>
        <li>
          <strong>Stop notifications:</strong> in the app&apos;s Account tab, or in your phone&apos;s settings.
        </li>
      </ul>
      <p>
        You must give your name and email to have an account; without them we can&apos;t verify you or keep the site safe. If you&apos;re unhappy with how
        we handle your details, contact us first. You can also complain to the Personal Data Protection Commissioner (Jabatan Perlindungan Data Peribadi).
      </p>

      <h2 id="security">Keeping It Safe</h2>
      <p>
        Everything travels encrypted (HTTPS). Report files are kept private and every time staff open one it is recorded. Staff must use two-step
        sign-in, and backups are encrypted.
      </p>
      <p>
        We review and improve these security measures from time to time as the site grows and new risks appear. No website can promise to be completely
        secure, so please use a strong password that you use only here, and turn on two-step sign-in. If we learn of a breach that affects your details, we will tell
        you and the authorities as the law requires.
      </p>

      <h2 id="storage">Cookies and Storage</h2>
      <p>
        We keep your sign-in in your browser&apos;s storage so you stay signed in. Cloudflare&apos;s &ldquo;I am human&rdquo; check may set a cookie to
        tell people from bots. There are no advertising or tracking cookies.
      </p>

      <h2 id="changes">Changes</h2>
      <p>If we change this notice, we&apos;ll update the date at the top, and tell you by email when the change matters.</p>
    </>
  );
}

/* Notis privasi dalam Bahasa Melayu. Mesti menyatakan perkara yang sama seperti versi bahasa Inggeris di atas. */
function PrivacyMs() {
  return (
    <>
      <p>
        Notis ini diberikan di bawah Akta Perlindungan Data Peribadi 2010 (PDPA) Malaysia. Ia meliputi laman web ini dan aplikasi Cendol Satay. Syarikat
        yang dinamakan di bawah &ldquo;Hubungi kami&rdquo; bertanggungjawab ke atas maklumat anda.
      </p>

      <h2 id="what">Apa yang Kami Kumpul</h2>
      <ul>
        <li>
          <strong>Akaun anda:</strong> nama, e-mel, dan nombor telefon jika anda menambahkannya; kata laluan anda (disimpan dalam bentuk yang diacak dan tidak
          boleh dibaca); tetapan log masuk dua langkah.
        </li>
        <li>
          <strong>Log masuk:</strong> tarikh, alamat internet (IP) anda dan jenis pelayar atau telefon anda, supaya kami dapat mengesan log masuk yang bukan
          oleh anda.
        </li>
        <li>
          <strong>Ulasan:</strong> apa yang anda tulis, foto anda, dan sama ada daftar masuk di lokasi (lokasi anda pada ketika itu) atau foto resit.
        </li>
        <li id="reports">
          <strong>Laporan komuniti:</strong> pin peta, masa, apa yang anda tulis, fail yang anda tambah (termasuk butiran kamera di dalamnya), alamat IP
          anda, dan mesej dengan penyemak kami.
        </li>
        <li>
          <strong>Perniagaan:</strong> dokumen tuntutan seperti sijil SSM, butiran yang anda tambah pada senarai perniagaan anda, invois dan slip
          pembayaran.
        </li>
        <li>
          <strong>Aplikasi:</strong> token pemberitahuan untuk telefon anda dan amaran yang anda pilih untuk terima.
        </li>
      </ul>
      <p>
        &ldquo;Berhampiran saya&rdquo; menggunakan lokasi anda hanya di dalam pelayar atau telefon anda untuk menyusun senarai. Lokasi itu tidak disimpan dan
        tidak sekali-kali dimasukkan ke dalam pautan.
      </p>

      <h2 id="why">Mengapa Kami Menggunakannya</h2>
      <ul>
        <li>Untuk mengendalikan akaun anda, memastikannya selamat dan menghantar kod serta e-mel yang anda perlukan.</li>
        <li>Untuk menyemak ulasan, laporan dan tuntutan sebelum apa-apa dipaparkan.</li>
        <li>Untuk mengebil perniagaan bagi pelan dan ruang ditaja, dan menyimpan rekod yang dikehendaki oleh undang-undang.</li>
        <li>Untuk mengesan dan membaiki masalah pada laman ini dan menghalang penyalahgunaan.</li>
      </ul>
      <p>Kami tidak menjual maklumat anda, dan kami tidak menggunakan kuki pengiklanan atau penjejakan.</p>

      <h2 id="public">Apa yang Boleh Dilihat oleh Orang Lain</h2>
      <p>
        Ulasan anda dipaparkan bersama nama anda. Dalam laporan komuniti, anda boleh memilih untuk menyembunyikan nama anda daripada umum. Amaran awam
        menggunakan kata-kata kami sendiri dan foto yang dikaburkan, tidak sekali-kali kata-kata, fail atau butiran hubungan anda. Penyemak kami sentiasa
        boleh melihat siapa yang menghantar laporan, supaya mereka boleh bertanya kepada anda tentangnya.
      </p>

      <h2 id="sharing">Siapa Lagi yang Melihatnya</h2>
      <ul>
        <li>
          <strong>Polis dan pihak berkuasa</strong>, apabila sesuatu laporan memerlukannya dan undang-undang membenarkannya. Setiap penyerahan direkodkan
          bersama nama pegawai dan nombor laporan polis.
        </li>
        <li>
          <strong>Perkhidmatan yang mengendalikan laman ini untuk kami:</strong> hos web kami, penyedia e-mel kami, Cloudflare (semakan &ldquo;Saya
          manusia&rdquo;), Expo (pemberitahuan aplikasi), perkhidmatan laporan ralat kami (butiran ranap tanpa nama anda), dan penyedia jubin peta
          (OpenStreetMap), yang dapat melihat alamat IP anda apabila peta dimuatkan. Sesetengah daripada mereka menyimpan data di luar Malaysia.
        </li>
      </ul>

      <h2 id="no-selling">Kami Tidak Sekali-Kali Menjual Maklumat Peribadi Anda</h2>
      <p>
        Kami tidak menjual, menyewakan atau memperdagangkan maklumat peribadi anda kepada sesiapa: tidak kepada pengiklan, broker data, perniagaan lain atau
        mana-mana pihak lain, dan tidak sebagai pertukaran untuk wang atau apa-apa balasan lain. Perkhidmatan yang disenaraikan di atas hanya mengendalikan
        maklumat anda untuk menjalankan laman ini bagi pihak kami, dan tidak boleh menggunakannya untuk tujuan mereka sendiri. Kami hanya menyerahkan
        maklumat kepada polis atau pihak berkuasa dalam keadaan yang diterangkan di atas.
      </p>

      <h2 id="how-long">Berapa Lama Kami Menyimpannya</h2>
      <ul>
        <li>Foto resit daripada ulasan: dipadam 90 hari selepas disemak.</li>
        <li>Fail daripada laporan yang ditolak atau ditarik balik: dipadam selepas 180 hari, kecuali jika fail itu telah diserahkan kepada polis.</li>
        <li>Invois dan rekod pembayaran: 7 tahun, seperti yang dikehendaki oleh undang-undang cukai Malaysia.</li>
        <li>Semua yang lain: selagi akaun anda dibuka. Apabila anda menutupnya, maklumat anda dihapuskan serta-merta.</li>
        <li>Sandaran yang disulitkan: maklumat yang telah dihapuskan akan hilang daripadanya dalam masa kira-kira enam bulan apabila sandaran lama dipadam.</li>
      </ul>

      <h2 id="rights">Pilihan Anda</h2>
      <ul>
        <li>
          <strong>Lihat maklumat anda:</strong> muat turun salinan pada bila-bila masa daripada{" "}
          <Link href="/account/privacy">Akaun › Privasi dan data anda</Link>.
        </li>
        <li>
          <strong>Betulkan maklumat:</strong> tukar nama, e-mel dan nombor telefon anda di bawah <Link href="/account">Akaun</Link>.
        </li>
        <li>
          <strong>Tutup akaun anda:</strong> juga di Akaun › Privasi. Maklumat anda dihapuskan dan ulasan anda diturunkan. Laporan yang sedang dikendalikan
          oleh pasukan kami kekal bersama mereka, tanpa nama anda.
        </li>
        <li>
          <strong>Hentikan pemberitahuan:</strong> di tab Akaun dalam aplikasi, atau dalam tetapan telefon anda.
        </li>
      </ul>
      <p>
        Anda mesti memberikan nama dan e-mel untuk mempunyai akaun; tanpanya kami tidak dapat mengesahkan anda atau memastikan laman ini selamat. Jika anda
        tidak berpuas hati dengan cara kami mengendalikan maklumat anda, hubungi kami dahulu. Anda juga boleh membuat aduan kepada Pesuruhjaya Perlindungan
        Data Peribadi (Jabatan Perlindungan Data Peribadi).
      </p>

      <h2 id="security">Memastikannya Selamat</h2>
      <p>
        Semua data dihantar secara tersulit (HTTPS). Fail laporan disimpan secara peribadi dan setiap kali kakitangan membukanya, ia direkodkan.
        Kakitangan mesti menggunakan log masuk dua langkah, dan sandaran disulitkan.
      </p>
      <p>
        Dari semasa ke semasa, kami menyemak dan menambah baik langkah keselamatan ini apabila laman ini berkembang dan risiko baharu muncul. Tiada laman web
        yang boleh menjanjikan keselamatan sepenuhnya, jadi sila gunakan kata laluan yang kukuh dan hanya untuk laman ini, serta hidupkan log masuk dua langkah.
        Jika kami mengetahui tentang pelanggaran data yang menjejaskan maklumat anda, kami akan memaklumkan anda dan pihak berkuasa seperti yang dikehendaki
        oleh undang-undang.
      </p>

      <h2 id="storage">Kuki dan Storan</h2>
      <p>
        Kami menyimpan log masuk anda dalam storan pelayar anda supaya anda kekal log masuk. Semakan &ldquo;Saya manusia&rdquo; oleh Cloudflare mungkin
        menetapkan kuki untuk membezakan manusia daripada bot. Tiada kuki pengiklanan atau penjejakan.
      </p>

      <h2 id="changes">Perubahan</h2>
      <p>Jika kami mengubah notis ini, kami akan mengemas kini tarikh di bahagian atas, dan memberitahu anda melalui e-mel apabila perubahan itu penting.</p>
    </>
  );
}

/* 中文隐私声明。内容必须与上面的英文版本一致。 */
function PrivacyZh() {
  return (
    <>
      <p>
        本声明根据马来西亚2010年个人资料保护法令（PDPA）发出，适用于本网站和 Cendol Satay 应用程序。「联系我们」一栏所列的公司负责管理您的个人资料。
      </p>

      <h2 id="what">我们收集什么</h2>
      <ul>
        <li>
          <strong>您的账户：</strong>姓名、电邮，以及您选择添加的电话号码；您的密码（以加密方式保存，任何人都无法读取）；双重验证登录的设置。
        </li>
        <li>
          <strong>登录记录：</strong>日期、您的网络（IP）地址，以及浏览器或手机类型，以便我们发现不是您本人的登录。
        </li>
        <li>
          <strong>评价：</strong>您写的内容、您的照片，以及到店打卡记录（您当时的位置）或收据照片。
        </li>
        <li id="reports">
          <strong>社区报告：</strong>地图标记、时间、您写的内容、您上传的文件（包括文件内的相机资料）、您的 IP 地址，以及您与我们核实人员之间的讯息。
        </li>
        <li>
          <strong>商家：</strong>认领商家所需的文件（例如 SSM 证书）、您在商家资料中添加的内容、发票和转账凭证。
        </li>
        <li>
          <strong>应用程序：</strong>您手机的通知令牌，以及您订阅了哪些警示。
        </li>
      </ul>
      <p>「附近」功能只在您的浏览器或手机里使用您的位置来排列列表。您的位置不会被保存，也绝不会放进任何链接。</p>

      <h2 id="why">我们为什么使用这些资料</h2>
      <ul>
        <li>为了运作和保护您的账户，并发送您需要的验证码和电邮。</li>
        <li>为了在显示任何内容之前核实评价、报告和认领申请。</li>
        <li>为了向商家收取配套和赞助版位的费用，并保存法律规定的记录。</li>
        <li>为了发现和修复网站问题，并防止滥用。</li>
      </ul>
      <p>我们不会出售您的资料，也不使用广告或追踪 cookie。</p>

      <h2 id="public">其他人可以看到什么</h2>
      <p>
        您的评价会连同您的名字一起显示。提交社区报告时，您可以选择不向公众显示您的名字。公众警示使用我们自己的文字和打码照片，绝不使用您的原话、文件或联系资料。我们的核实人员始终可以看到报告是谁提交的，以便向您询问详情。
      </p>

      <h2 id="sharing">还有谁会看到</h2>
      <ul>
        <li>
          <strong>警方和有关当局</strong>：在报告有需要且法律允许的情况下。每一次移交都会记录警员的姓名和警方报案编号。
        </li>
        <li>
          <strong>为我们运作网站的服务商：</strong>我们的网站主机、电邮服务商、Cloudflare（「我是真人」验证）、Expo（应用程序通知）、我们的错误报告服务（不含您名字的崩溃资料），以及地图图块供应商（OpenStreetMap），后者会在地图加载时看到您的 IP 地址。其中一些服务商会把资料储存在马来西亚境外。
        </li>
      </ul>

      <h2 id="no-selling">我们绝不出售您的个人资料</h2>
      <p>
        我们不会把您的个人资料出售、出租或交换给任何人：不给广告商、资料中介、其他商家或任何其他方，也不会为了金钱或任何其他回报这样做。上面列出的服务商只为替我们运作网站而处理您的资料，不得把资料用于他们自己的用途。我们只会在上述情况下把资料交给警方或有关当局。
      </p>

      <h2 id="how-long">我们保存多久</h2>
      <ul>
        <li>评价的收据照片：核实后90天删除。</li>
        <li>被拒绝或撤回的报告中的文件：180天后删除，除非已移交警方。</li>
        <li>发票和付款记录：按马来西亚税务法律规定保存7年。</li>
        <li>其他一切资料：在您的账户有效期间保存。您注销账户后，您的资料会立即被清除。</li>
        <li>加密备份：随着旧备份被删除，已清除的资料会在大约六个月内从备份中消失。</li>
      </ul>

      <h2 id="rights">您的选择</h2>
      <ul>
        <li>
          <strong>查看您的资料：</strong>随时在<Link href="/account/privacy">账户 › 隐私与您的资料</Link>下载一份副本。
        </li>
        <li>
          <strong>更正资料：</strong>在<Link href="/account">账户</Link>更改您的姓名、电邮和电话。
        </li>
        <li>
          <strong>注销您的账户：</strong>同样在「账户 › 隐私」。您的资料会被清除，您的评价也会被撤下。我们团队已在处理的报告会继续保留，但不会附上您的名字。
        </li>
        <li>
          <strong>停止通知：</strong>在应用程序的「账户」页，或在您的手机设置中。
        </li>
      </ul>
      <p>
        您必须提供姓名和电邮才能拥有账户；没有这些资料，我们就无法核实您的身份或维护网站安全。如果您对我们处理您资料的方式不满意，请先联系我们。您也可以向个人资料保护专员（Jabatan Perlindungan Data Peribadi）投诉。
      </p>

      <h2 id="security">保障资料安全</h2>
      <p>
        所有资料都以加密方式传输（HTTPS）。报告文件以私密方式保存，职员每次打开都会被记录。职员必须使用双重验证登录，备份也经过加密。
      </p>
      <p>
        随着网站发展和新风险出现，我们会不时检讨和加强这些安全措施。没有任何网站能保证百分之百安全，因此请使用只用于本网站的高强度密码，并开启双重验证登录。如果我们得知有资料外泄事件影响到您的资料，我们会按法律规定通知您和有关当局。
      </p>

      <h2 id="storage">Cookie 和储存</h2>
      <p>
        我们把您的登录状态保存在浏览器的储存空间里，让您保持登录。Cloudflare 的「我是真人」验证可能会设置一个 cookie，用来分辨真人和机器人。我们没有任何广告或追踪 cookie。
      </p>

      <h2 id="changes">更改</h2>
      <p>如果我们更改本声明，会更新页面顶部的日期；若更改内容重要，我们也会通过电邮通知您。</p>
    </>
  );
}
