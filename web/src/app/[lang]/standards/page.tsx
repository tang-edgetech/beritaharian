import { LegalPage } from "@/components/site/legal-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return {
    title: (await getServerTitleCase())(t("Editorial standards")),
    description: t("How Cendol Satay checks stories, labels them, corrects mistakes and keeps sponsors apart from the news."),
    alternates: alternatesFor(await getLang(), "/standards"),
  };
}

/* The page text comes in three versions: English, Bahasa Melayu and Chinese. Change them all together, and keep the section ids the same (other pages link to them). */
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
      {lang === "ms" ? <StandardsMs /> : lang === "zh" ? <StandardsZh /> : <StandardsEn />}
    </LegalPage>
  );
}

function StandardsEn() {
  return (
    <>
      <h2 id="checking">Every Story Is Checked by a Second Person</h2>
      <p>
        A journalist writes the story and lists the sources. A different person, our verifier, checks the facts before an editor publishes it. Nobody
        checks their own story.
      </p>

      <h2 id="labels">What the Labels Mean</h2>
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

      <h2 id="reports">Community Reports and Alerts</h2>
      <p>
        Reports from readers are never published as they are. Our verifiers check each one, and a public alert is written in our own words, with faces and
        number plates blurred. We never show who sent a report.
      </p>

      <h2 id="independence">Sponsors and the News</h2>
      <p>
        Businesses can pay for a sponsored spot, always labelled &ldquo;Sponsored&rdquo;. Sponsors don&apos;t see stories before they are published and
        can&apos;t ask us to change or remove one. Paid plans never change the order of places or reviews.
      </p>

      <h2 id="reviews">Reviews of Places</h2>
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
      <h2 id="checking">Setiap Berita Disemak oleh Orang Kedua</h2>
      <p>
        Seorang wartawan menulis berita dan menyenaraikan sumbernya. Orang lain, iaitu penyemak kami, menyemak fakta sebelum editor menerbitkannya. Tiada
        sesiapa menyemak berita tulisannya sendiri.
      </p>

      <h2 id="labels">Maksud Label</h2>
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

      <h2 id="reports">Laporan Komuniti dan Amaran</h2>
      <p>
        Laporan daripada pembaca tidak sekali-kali diterbitkan begitu sahaja. Penyemak kami menyemak setiap laporan, dan amaran awam ditulis dengan
        kata-kata kami sendiri, dengan wajah dan nombor plat dikaburkan. Kami tidak sekali-kali mendedahkan siapa yang menghantar laporan.
      </p>

      <h2 id="independence">Penaja dan Berita</h2>
      <p>
        Perniagaan boleh membayar untuk ruang ditaja, yang sentiasa berlabel &ldquo;Ditaja&rdquo;. Penaja tidak melihat berita sebelum diterbitkan dan
        tidak boleh meminta kami mengubah atau membuang mana-mana berita. Pelan berbayar tidak sekali-kali mengubah susunan tempat atau ulasan.
      </p>

      <h2 id="reviews">Ulasan Tempat</h2>
      <p>
        Ulasan hanya dikira jika ada bukti lawatan: daftar masuk di lokasi atau foto resit yang diperiksa oleh pasukan kami. Pemilik boleh membalas ulasan
        tetapi tidak boleh memadamnya. Kami membuang ulasan yang palsu, kesat atau tidak berkaitan.
      </p>
    </>
  );
}

function StandardsZh() {
  return (
    <>
      <h2 id="checking">每则新闻都由第二个人核实</h2>
      <p>记者撰写新闻并列出消息来源。另一个人，也就是我们的核实人员，会在编辑发布之前核查事实。没有人核实自己写的新闻。</p>

      <h2 id="labels">标签的意思</h2>
      <ul>
        <li>
          <strong>已核实：</strong>事实在发布前已经核查。
        </li>
        <li>
          <strong>持续更新中：</strong>紧急新闻，因为大家需要马上知道，所以我们先发布。我们仍在核实，新闻内容会有所更改。
        </li>
        <li>
          <strong>已更正：</strong>我们在发布后更改了某项事实。文末的说明会写明更改了什么以及何时更改。
        </li>
      </ul>

      <h2 id="sources">消息来源</h2>
      <p>
        我们尽可能列明消息来源，并附上官方声明和文件的链接。如果有人只能以匿名方式向我们透露消息，编辑必须知道对方的身份，并同意确有匿名的必要。
      </p>

      <h2 id="corrections">更正</h2>
      <p>
        如果我们弄错了事实，我们会更正，并在新闻下方说明。我们不会悄悄修改事实。错别字等小修改不会另加说明。如要报告错误，请电邮给我们，附上链接并说明哪里出错；我们会在两个工作日内回复。
      </p>

      <h2 id="reports">社区报告和警示</h2>
      <p>
        读者的报告绝不会原封不动地发布。我们的核实人员会逐一核实，公众警示则以我们自己的文字撰写，人脸和车牌都会打码。我们绝不公开报告是谁提交的。
      </p>

      <h2 id="independence">赞助商与新闻</h2>
      <p>
        商家可以付费购买赞助版位，这些版位一律标明「赞助内容」。赞助商不会在新闻发布前看到内容，也不能要求我们修改或删除任何新闻。付费配套绝不会改变商家或评价的排列顺序。
      </p>

      <h2 id="reviews">商家评价</h2>
      <p>
        评价必须附有到访证明才算数：在该商家到店打卡，或上传由我们团队查看的收据照片。业者可以回复评价，但不能删除评价。我们会撤下虚假、辱骂或离题的评价。
      </p>
    </>
  );
}
