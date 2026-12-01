import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: t("Editorial standards"),
    description: t("How Cendol Satay checks stories, labels them, corrects mistakes and keeps sponsors apart from the news."),
    alternates: alternatesFor(await getLang(), "/standards"),
  };
}

/* The page text comes in two versions, English and Bahasa Melayu. Change both together, and keep the section ids the same (other pages link to them). */
export default async function StandardsPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="standards-page"
      title={t("Editorial standards")}
      lead={t("How we check stories before you read them, and what we do when we get something wrong.")}
      updated={t("1 December 2026")}
      current="/standards"
    >
      {lang === "ms" ? <StandardsMs /> : <StandardsEn />}
    </LegalPage>
  );
}

function StandardsEn() {
  return (
    <>
      <h2 id="checking">Every story is checked by a second person</h2>
      <p>
        A journalist writes the story and lists the sources. A different person, our verifier, checks the facts before an editor publishes it. Nobody
        checks their own story.
      </p>

      <h2 id="labels">What the labels mean</h2>
      <ul>
        <li>
          <strong>Verified:</strong> the facts were checked before publishing.
        </li>
        <li>
          <strong>Developing:</strong> urgent news we put out first because people need to know now. We are still checking, and the story will change.
        </li>
        <li>
          <strong>Corrected:</strong> we changed a fact after publishing. The note at the end says what changed and when.
        </li>
      </ul>

      <h2 id="sources">Sources</h2>
      <p>
        We name our sources where we can and link to official statements and documents. When someone can only speak to us without their name, an editor
        must know who they are and agree it is needed.
      </p>

      <h2 id="corrections">Corrections</h2>
      <p>
        If we get a fact wrong, we fix it and say so under the story. We don&apos;t quietly edit facts. Small fixes like spelling don&apos;t get a note.
        To report a mistake, email us with the link and what&apos;s wrong; we reply within two working days.
      </p>

      <h2 id="reports">Community reports and alerts</h2>
      <p>
        Reports from readers are never published as they are. Our verifiers check each one, and a public alert is written in our own words, with faces and
        number plates blurred. We never show who sent a report.
      </p>

      <h2 id="independence">Sponsors and the news</h2>
      <p>
        Businesses can pay for a sponsored spot, always labelled &ldquo;Sponsored&rdquo;. Sponsors don&apos;t see stories before they are published and
        can&apos;t ask us to change or remove one. Paid plans never change the order of places or reviews.
      </p>

      <h2 id="reviews">Reviews of places</h2>
      <p>
        A review counts only with proof of a visit: a check-in at the place or a receipt photo our team looks at. Owners can reply to reviews but
        can&apos;t delete them. We take down reviews that are fake, abusive or off-topic.
      </p>
    </>
  );
}

function StandardsMs() {
  return (
    <>
      <h2 id="checking">Setiap berita disemak oleh orang kedua</h2>
      <p>
        Seorang wartawan menulis berita dan menyenaraikan sumbernya. Orang lain, iaitu penyemak kami, menyemak fakta sebelum editor menerbitkannya. Tiada
        sesiapa menyemak berita tulisannya sendiri.
      </p>

      <h2 id="labels">Maksud label</h2>
      <ul>
        <li>
          <strong>Disahkan:</strong> fakta telah disemak sebelum diterbitkan.
        </li>
        <li>
          <strong>Sedang berkembang:</strong> berita mendesak yang kami siarkan dahulu kerana orang ramai perlu tahu sekarang. Kami masih menyemak, dan
          berita ini akan berubah.
        </li>
        <li>
          <strong>Diperbetulkan:</strong> kami mengubah fakta selepas berita diterbitkan. Nota di hujung berita menyatakan apa yang berubah dan bila.
        </li>
      </ul>

      <h2 id="sources">Sumber</h2>
      <p>
        Kami menamakan sumber kami apabila boleh dan memautkan kenyataan rasmi serta dokumen. Apabila seseorang hanya boleh bercakap dengan kami tanpa
        namanya disiarkan, editor mesti tahu siapa dia dan bersetuju bahawa ia memang perlu.
      </p>

      <h2 id="corrections">Pembetulan</h2>
      <p>
        Jika kami tersilap fakta, kami membetulkannya dan menyatakannya di bawah berita. Kami tidak mengubah fakta secara senyap. Pembetulan kecil seperti
        ejaan tidak diberi nota. Untuk melaporkan kesilapan, e-mel kami bersama pautan dan apa yang salah; kami akan membalas dalam masa dua hari bekerja.
      </p>

      <h2 id="reports">Laporan komuniti dan amaran</h2>
      <p>
        Laporan daripada pembaca tidak sekali-kali diterbitkan begitu sahaja. Penyemak kami menyemak setiap laporan, dan amaran awam ditulis dengan
        kata-kata kami sendiri, dengan wajah dan nombor plat dikaburkan. Kami tidak sekali-kali mendedahkan siapa yang menghantar laporan.
      </p>

      <h2 id="independence">Penaja dan berita</h2>
      <p>
        Perniagaan boleh membayar untuk ruang ditaja, yang sentiasa berlabel &ldquo;Ditaja&rdquo;. Penaja tidak melihat berita sebelum diterbitkan dan
        tidak boleh meminta kami mengubah atau membuang mana-mana berita. Pelan berbayar tidak sekali-kali mengubah susunan tempat atau ulasan.
      </p>

      <h2 id="reviews">Ulasan tempat</h2>
      <p>
        Ulasan hanya dikira jika ada bukti lawatan: daftar masuk di lokasi atau foto resit yang diperiksa oleh pasukan kami. Pemilik boleh membalas ulasan
        tetapi tidak boleh memadamnya. Kami membuang ulasan yang palsu, kesat atau tidak berkaitan.
      </p>
    </>
  );
}
