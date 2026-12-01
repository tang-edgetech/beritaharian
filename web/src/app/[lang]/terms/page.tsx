import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: t("Terms of use"),
    description: t("The rules for using Cendol Satay: accounts, reviews, reports, business plans and our stories."),
    alternates: alternatesFor(await getLang(), "/terms"),
  };
}

/*
  Plain-language terms, in English and Bahasa Melayu. The two versions must say the same things: change both together.
  Have BOTH language versions reviewed by a lawyer before launch.
*/
export default async function TermsPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="terms-page"
      title={t("Terms of use")}
      lead={t("The ground rules for using Cendol Satay, in plain words.")}
      updated={t("1 December 2026")}
      current="/terms"
    >
      {lang === "ms" ? <TermsMs /> : <TermsEn />}
    </LegalPage>
  );
}

function TermsEn() {
  return (
    <>
      <p>By using this website or the Cendol Satay app you agree to these terms. If you don&apos;t agree, please don&apos;t use them.</p>

      <h2 id="accounts">Your account</h2>
      <ul>
        <li>One account per person, with your real name and an email you use. You must be 13 or older.</li>
        <li>Keep your password to yourself. You are responsible for what is done with your account.</li>
        <li>We may suspend an account that breaks these terms, and we&apos;ll tell you why.</li>
      </ul>

      <h2 id="posting">What you send us</h2>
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

      <h2 id="content">Our stories and pictures</h2>
      <p>
        Stories, photos and the site&apos;s design belong to Cendol Satay or the people who license them to us. Share links freely; please don&apos;t copy
        whole stories or photos without asking. Map data is © OpenStreetMap contributors.
      </p>

      <h2 id="limits">Limits</h2>
      <p>
        We work hard to be accurate, but news changes and places change their hours. Alerts are for information only:{" "}
        <strong>in an emergency, call 999</strong>. We aren&apos;t responsible for losses from relying on the site, as far as the law allows.
      </p>

      <h2 id="changes">Changes and the law</h2>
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

      <h2 id="accounts">Akaun anda</h2>
      <ul>
        <li>Satu akaun bagi setiap orang, dengan nama sebenar anda dan e-mel yang anda gunakan. Anda mesti berumur 13 tahun ke atas.</li>
        <li>Jangan kongsi kata laluan anda. Anda bertanggungjawab atas apa yang dilakukan dengan akaun anda.</li>
        <li>Kami boleh menggantung akaun yang melanggar terma ini, dan kami akan memberitahu anda sebabnya.</li>
      </ul>

      <h2 id="posting">Apa yang anda hantar kepada kami</h2>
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

      <h2 id="content">Berita dan gambar kami</h2>
      <p>
        Berita, foto dan reka bentuk laman ini milik Cendol Satay atau pihak yang melesenkannya kepada kami. Kongsi pautan dengan bebas; sila jangan salin
        keseluruhan berita atau foto tanpa meminta kebenaran. Data peta © penyumbang OpenStreetMap.
      </p>

      <h2 id="limits">Had tanggungjawab</h2>
      <p>
        Kami berusaha sedaya upaya untuk tepat, tetapi berita berubah dan tempat menukar waktu operasi mereka. Amaran adalah untuk makluman sahaja:{" "}
        <strong>dalam kecemasan, hubungi 999</strong>. Kami tidak bertanggungjawab atas kerugian akibat bergantung pada laman ini, setakat yang dibenarkan
        oleh undang-undang.
      </p>

      <h2 id="changes">Perubahan dan undang-undang</h2>
      <p>
        Kami mungkin mengemas kini terma ini; tarikh di bahagian atas menunjukkan versi terkini, dan kami akan menghantar e-mel kepada anda tentang
        perubahan penting. Terma ini tertakluk kepada undang-undang Malaysia.
      </p>
    </>
  );
}
