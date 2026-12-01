import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: t("Privacy notice"),
    description: t("What personal details Cendol Satay keeps, why, for how long, who sees them and how to get a copy or close your account."),
    alternates: alternatesFor(await getLang(), "/privacy"),
  };
}

/*
  Privacy notice under Malaysia's Personal Data Protection Act 2010.
  Keep it true to what the code does (retention periods, providers). The Act asks for the notice in
  Bahasa Melayu as well as English, so there are two versions below that must say the same things:
  change both together. Have BOTH language versions reviewed by a lawyer before launch.
*/
export default async function PrivacyPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="privacy-page"
      title={t("Privacy notice")}
      lead={t("What we keep about you, why, for how long, and how to get a copy or close your account.")}
      updated={t("1 December 2026")}
      current="/privacy"
    >
      {lang === "ms" ? <PrivacyMs /> : <PrivacyEn />}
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

      <h2 id="what">What we collect</h2>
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

      <h2 id="why">Why we use it</h2>
      <ul>
        <li>To run your account, keep it secure and send the codes and emails you need.</li>
        <li>To check reviews, reports and claims before anything is shown.</li>
        <li>To bill businesses for plans and sponsored spots, and keep the records the law requires.</li>
        <li>To find and fix problems with the site and stop abuse.</li>
      </ul>
      <p>We don&apos;t sell your details, and we don&apos;t use advertising or tracking cookies.</p>

      <h2 id="public">What other people can see</h2>
      <p>
        Your reviews show with your name. On a community report you can choose to hide your name from the public. Public alerts use our own words and
        blurred photos, never your words, files or contact details. Our verifiers can always see who sent a report, so they can ask you about it.
      </p>

      <h2 id="sharing">Who else sees it</h2>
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

      <h2 id="how-long">How long we keep it</h2>
      <ul>
        <li>Receipt photos from reviews: deleted 90 days after they are checked.</li>
        <li>Files from reports that are rejected or withdrawn: deleted after 180 days, unless they were handed to the police.</li>
        <li>Invoices and payment records: 7 years, as Malaysian tax law requires.</li>
        <li>Everything else: while your account is open. When you close it, your details are wiped straight away.</li>
        <li>Encrypted backups: wiped details disappear from them within about six months as old backups are deleted.</li>
      </ul>

      <h2 id="rights">Your choices</h2>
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

      <h2 id="security">Keeping it safe</h2>
      <p>
        Everything travels encrypted (HTTPS). Report files are kept private and every time staff open one it is recorded. Staff must use two-step
        sign-in, and backups are encrypted.
      </p>

      <h2 id="storage">Cookies and storage</h2>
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

      <h2 id="what">Apa yang kami kumpul</h2>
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

      <h2 id="why">Mengapa kami menggunakannya</h2>
      <ul>
        <li>Untuk mengendalikan akaun anda, memastikannya selamat dan menghantar kod serta e-mel yang anda perlukan.</li>
        <li>Untuk menyemak ulasan, laporan dan tuntutan sebelum apa-apa dipaparkan.</li>
        <li>Untuk mengebil perniagaan bagi pelan dan ruang ditaja, dan menyimpan rekod yang dikehendaki oleh undang-undang.</li>
        <li>Untuk mengesan dan membaiki masalah pada laman ini dan menghalang penyalahgunaan.</li>
      </ul>
      <p>Kami tidak menjual maklumat anda, dan kami tidak menggunakan kuki pengiklanan atau penjejakan.</p>

      <h2 id="public">Apa yang boleh dilihat oleh orang lain</h2>
      <p>
        Ulasan anda dipaparkan bersama nama anda. Dalam laporan komuniti, anda boleh memilih untuk menyembunyikan nama anda daripada umum. Amaran awam
        menggunakan kata-kata kami sendiri dan foto yang dikaburkan, tidak sekali-kali kata-kata, fail atau butiran hubungan anda. Penyemak kami sentiasa
        boleh melihat siapa yang menghantar laporan, supaya mereka boleh bertanya kepada anda tentangnya.
      </p>

      <h2 id="sharing">Siapa lagi yang melihatnya</h2>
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

      <h2 id="how-long">Berapa lama kami menyimpannya</h2>
      <ul>
        <li>Foto resit daripada ulasan: dipadam 90 hari selepas disemak.</li>
        <li>Fail daripada laporan yang ditolak atau ditarik balik: dipadam selepas 180 hari, kecuali jika fail itu telah diserahkan kepada polis.</li>
        <li>Invois dan rekod pembayaran: 7 tahun, seperti yang dikehendaki oleh undang-undang cukai Malaysia.</li>
        <li>Semua yang lain: selagi akaun anda dibuka. Apabila anda menutupnya, maklumat anda dihapuskan serta-merta.</li>
        <li>Sandaran yang disulitkan: maklumat yang telah dihapuskan akan hilang daripadanya dalam masa kira-kira enam bulan apabila sandaran lama dipadam.</li>
      </ul>

      <h2 id="rights">Pilihan anda</h2>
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

      <h2 id="security">Memastikannya selamat</h2>
      <p>
        Semua data dihantar secara tersulit (HTTPS). Fail laporan disimpan secara peribadi dan setiap kali kakitangan membukanya, ia direkodkan.
        Kakitangan mesti menggunakan log masuk dua langkah, dan sandaran disulitkan.
      </p>

      <h2 id="storage">Kuki dan storan</h2>
      <p>
        Kami menyimpan log masuk anda dalam storan pelayar anda supaya anda kekal log masuk. Semakan &ldquo;Saya manusia&rdquo; oleh Cloudflare mungkin
        menetapkan kuki untuk membezakan manusia daripada bot. Tiada kuki pengiklanan atau penjejakan.
      </p>

      <h2 id="changes">Perubahan</h2>
      <p>Jika kami mengubah notis ini, kami akan mengemas kini tarikh di bahagian atas, dan memberitahu anda melalui e-mel apabila perubahan itu penting.</p>
    </>
  );
}
