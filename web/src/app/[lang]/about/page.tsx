import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: t("About us"),
    description: t("Who runs Cendol Satay, what we do for Melaka, and how the site pays for itself."),
    alternates: alternatesFor(await getLang(), "/about"),
  };
}

/* The page text comes in two versions, English and Bahasa Melayu. Change both together. */
export default async function AboutPage() {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <LegalPage
      name="about-page"
      title={t("About Cendol Satay")}
      lead={t("Melaka news you can trust, places worth the trip, and a way to tell us what's happening on your street.")}
      updated={t("1 December 2026")}
      current="/about"
    >
      {lang === "ms" ? <AboutMs /> : <AboutEn />}
    </LegalPage>
  );
}

function AboutEn() {
  return (
    <>
      <h2>What we do</h2>
      <ul>
        <li>
          <strong>News.</strong> Local stories, checked by a second person before they go live. Read{" "}
          <Link href="/standards">how we check stories</Link>.
        </li>
        <li>
          <strong>Peta Melaka.</strong> Places to eat, shop and visit across Melaka. Reviews only count when the writer shows they were there.
        </li>
        <li>
          <strong>Community reports.</strong> Readers tell us about floods, road damage, scams and more. Our team checks each one before anything is shown
          as a public alert.
        </li>
      </ul>

      <h2>How the site pays for itself</h2>
      <p>
        Businesses can choose a paid plan for extra photos and visit stats, or book a sponsored spot. Paid spots always carry a &ldquo;Sponsored&rdquo;
        label. Paying never moves a place up in the normal list, never hides a review, and never changes what our newsroom writes.
      </p>

      <h2>Tell us something</h2>
      <p>
        Spotted a mistake? Email us with the link and what&apos;s wrong. Something happening near you? <Link href="/report">Send a report</Link>. Own a
        business? Find it on <Link href="/places">Peta Melaka</Link> and claim it.
      </p>
    </>
  );
}

function AboutMs() {
  return (
    <>
      <h2>Apa yang kami buat</h2>
      <ul>
        <li>
          <strong>Berita.</strong> Berita tempatan yang disemak oleh orang kedua sebelum diterbitkan. Baca{" "}
          <Link href="/standards">cara kami menyemak berita</Link>.
        </li>
        <li>
          <strong>Peta Melaka.</strong> Tempat untuk makan, membeli-belah dan dilawati di seluruh Melaka. Ulasan hanya dikira apabila penulis menunjukkan
          bahawa dia memang pernah ke sana.
        </li>
        <li>
          <strong>Laporan komuniti.</strong> Pembaca memberitahu kami tentang banjir, jalan rosak, penipuan dan banyak lagi. Pasukan kami menyemak setiap
          laporan sebelum apa-apa dipaparkan sebagai amaran awam.
        </li>
      </ul>

      <h2>Bagaimana laman ini menampung kosnya</h2>
      <p>
        Perniagaan boleh memilih pelan berbayar untuk lebih banyak foto dan statistik lawatan, atau menempah ruang ditaja. Ruang berbayar sentiasa
        berlabel &ldquo;Ditaja&rdquo;. Bayaran tidak sekali-kali menaikkan kedudukan tempat dalam senarai biasa, menyembunyikan ulasan, atau mengubah apa
        yang ditulis oleh bilik berita kami.
      </p>

      <h2>Beritahu kami</h2>
      <p>
        Nampak kesilapan? E-mel kami bersama pautan dan apa yang salah. Ada sesuatu berlaku berhampiran anda? <Link href="/report">Hantar laporan</Link>.
        Ada perniagaan sendiri? Cari di <Link href="/places">Peta Melaka</Link> dan tuntut tempat anda.
      </p>
    </>
  );
}
