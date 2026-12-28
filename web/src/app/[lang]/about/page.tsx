import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "@/components/site/link";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: (await getServerTitleCase())(t("About us")),
    description: t("Who runs Cendol Satay, what we do for Melaka, and how the site pays for itself."),
    alternates: alternatesFor(await getLang(), "/about"),
  };
}

/* The page text comes in three versions: English, Bahasa Melayu and Chinese. Change them all together. */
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
      {lang === "ms" ? <AboutMs /> : lang === "zh" ? <AboutZh /> : <AboutEn />}
    </LegalPage>
  );
}

function AboutEn() {
  return (
    <>
      <h2>What We Do</h2>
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

      <h2>How the Site Pays for Itself</h2>
      <p>
        Businesses can choose a paid plan for extra photos and visit stats, or book a sponsored spot. Paid spots always carry a &ldquo;Sponsored&rdquo;
        label. Paying never moves a place up in the normal list, never hides a review, and never changes what our newsroom writes.
      </p>

      <h2>Tell Us Something</h2>
      <p>
        Spotted a mistake? Email us with the link and what&apos;s wrong. Something happening near you? <Link href="/report">Send a report</Link>. Own a
        business? Find it in the <Link href="/business/directory">business directory</Link> and claim it.
      </p>
    </>
  );
}

function AboutMs() {
  return (
    <>
      <h2>Apa yang Kami Buat</h2>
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

      <h2>Bagaimana Laman Ini Menampung Kosnya</h2>
      <p>
        Perniagaan boleh memilih pelan berbayar untuk lebih banyak foto dan statistik lawatan, atau menempah ruang ditaja. Ruang berbayar sentiasa
        berlabel &ldquo;Ditaja&rdquo;. Bayaran tidak sekali-kali menaikkan kedudukan tempat dalam senarai biasa, menyembunyikan ulasan, atau mengubah apa
        yang ditulis oleh bilik berita kami.
      </p>

      <h2>Beritahu Kami</h2>
      <p>
        Nampak kesilapan? E-mel kami bersama pautan dan apa yang salah. Ada sesuatu berlaku berhampiran anda? <Link href="/report">Hantar laporan</Link>.
        Ada perniagaan sendiri? Cari di <Link href="/business/directory">direktori perniagaan</Link> dan tuntut tempat anda.
      </p>
    </>
  );
}

function AboutZh() {
  return (
    <>
      <h2>我们做什么</h2>
      <ul>
        <li>
          <strong>新闻。</strong>本地新闻在发布前都由第二个人核实。请看<Link href="/standards">我们如何核实新闻</Link>。
        </li>
        <li>
          <strong>Peta Melaka（马六甲地图）。</strong>马六甲各地吃喝、购物和游玩的去处。写评价的人必须证明自己确实去过，评价才算数。
        </li>
        <li>
          <strong>社区报告。</strong>读者向我们报告水灾、道路损坏、诈骗等事情。我们的团队会先核实每一份报告，才会把任何内容作为公众警示发出。
        </li>
      </ul>

      <h2>网站如何维持运作</h2>
      <p>
        商家可以选择付费配套，以获得更多照片和浏览数据，或预订赞助版位。付费版位一律标明「赞助内容」。付费绝不会让商家在一般列表中排得更前，绝不会隐藏任何评价，也绝不会改变我们新闻编辑部所写的内容。
      </p>

      <h2>告诉我们</h2>
      <p>
        发现错误？请电邮给我们，附上链接并说明哪里出错。附近发生了什么事？<Link href="/report">提交报告</Link>。您是商家业者？在
        <Link href="/business/directory">商家名录</Link>中找到您的商家并认领它。
      </p>
    </>
  );
}
