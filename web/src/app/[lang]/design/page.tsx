import { ArrowLink, PillButton, PillLink } from "@/components/design/buttons";
import { ChineseHeadlineFont } from "@/components/design/chinese-headline-font";
import { FolderCard } from "@/components/design/folder-card";
import { IconRow } from "@/components/design/icon-row";
import { Ribbon } from "@/components/design/ribbon";
import { ALLOW_INDEXING } from "@/lib/site-info";
import { Building2, Car, CloudRain, Newspaper, Phone, Store, Users, Utensils } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Design Pieces", robots: { index: false, follow: false } };

/** Sample headlines in the three languages of the site. */
const HEADLINES = [
  { lang: "en", name: "English", big: "Flooding at Kota Laksamana", small: "What's On in Melaka" },
  { lang: "ms", name: "Bahasa Melayu", big: "Banjir di Kota Laksamana", small: "Acara Menarik di Melaka" },
  { lang: "zh-Hans", name: "中文", big: "哥打拉沙马纳发生水灾", small: "马六甲精彩活动" },
];

/**
 * /design: every shared piece of the new look on one page, for checking them by eye in light, dark and on a phone.
 * Staff only, so it is in plain English and answers "not found" on the live site.
 */
export default function DesignPage() {
  if (ALLOW_INDEXING) notFound();
  return (
    <div className="design-page flex flex-col gap-12 py-8">
      <ChineseHeadlineFont />
      <header className="site-container flex flex-col gap-3">
        <h1 className="headline text-4xl sm:text-6xl">Design Pieces</h1>
        <p className="page-lead max-w-prose">The shared parts of the new look. Headlines and cards here are samples. This page does not exist on the live site.</p>
      </header>

      <Piece title="Headline, Weight 600">
        <ul className="grid gap-6 md:grid-cols-3">
          {HEADLINES.map((sample) => (
            <li key={sample.lang} className="flex min-w-0 flex-col gap-3 border-t-4 border-marigold-400 pt-3">
              <p className="text-sm font-semibold">{sample.name}</p>
              <p className="headline text-4xl" lang={sample.lang}>
                {sample.big}
              </p>
              <p className="headline text-2xl" lang={sample.lang}>
                {sample.small}
              </p>
            </li>
          ))}
        </ul>
      </Piece>

      <Piece title="Icon Row">
        <IconRow
          label="Sample sections"
          items={[
            { key: "all", href: "/news", label: "Latest", icon: <Newspaper aria-hidden />, active: true },
            { key: "local", href: "/news/local", label: "Local", icon: <Building2 aria-hidden /> },
            { key: "traffic", href: "/news/traffic", label: "Traffic & Roads", icon: <Car aria-hidden /> },
            { key: "food", href: "/news/food", label: "Food", icon: <Utensils aria-hidden /> },
            { key: "community", href: "/news/community", label: "Community", icon: <Users aria-hidden /> },
            { key: "weather", href: "/alerts", label: "Weather", icon: <CloudRain aria-hidden /> },
            { key: "business", href: "/business", label: "Business", icon: <Store aria-hidden /> },
          ]}
        />
      </Piece>

      <Piece title="Folder Cards">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FolderCard href="/news" tone="satay" size="lead" className="sm:col-span-2" eyebrow="Lead Story, Community" title="Sample: old bullock carts return to the road" footer="Umbai" />
          <FolderCard href="/news/local" tone="marigold" eyebrow="Local" title="Sample: new walkway opens by the river" footer="Bandar Hilir" />
          <FolderCard href="/news/community" tone="cream" eyebrow="Community" title="Contoh: gotong-royong di Klebang" lang="ms" footer="Klebang" />
          <FolderCard href="/business" tone="pandan" eyebrow="Open Now" title="示例：河边咖啡馆开张" lang="zh-Hans" footer="Jonker Street" />
          <FolderCard href="/news/traffic" tone="gula" eyebrow="Traffic" title="Sample: one lane closed for repairs" footer="Ayer Keroh" />
        </div>
      </Piece>

      <section className="flex flex-col gap-2">
        <h2 className="headline site-container w-full text-2xl">Ribbon</h2>
        <Ribbon
          tapes={[
            { tone: "pandan", words: ["Checked Before Posting", "Floods", "Road Closures", "Food", "Community"] },
            { tone: "satay", words: ["What's On in Melaka", "New Year's Eve", "This Week", "Near You"] },
          ]}
        />
      </section>

      <Piece title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <ArrowLink href="/business">View Business</ArrowLink>
          <PillLink href="/news" size="lg">
            Read the Story
          </PillLink>
          <PillLink href="/business">Main Action</PillLink>
          <PillLink href="/business" tone="pandan">
            <Phone className="size-4" aria-hidden />
            Call
          </PillLink>
          <PillLink href="/news" tone="dark">
            Dark
          </PillLink>
          <PillLink href="/news" tone="outline">
            Outline
          </PillLink>
          <PillButton disabled>Not Available</PillButton>
        </div>
      </Piece>
    </div>
  );
}

function Piece({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="site-container flex flex-col gap-4">
      <h2 className="headline text-2xl">{title}</h2>
      {children}
    </section>
  );
}
