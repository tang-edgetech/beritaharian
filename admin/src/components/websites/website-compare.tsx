"use client";

import { StatusBadge } from "@/components/status-badge";
import { PAGE_LABELS, SECTION_LABELS } from "@/lib/websites";
import type { MediaItem, SiteSection, SiteSectionKey, SiteSnapshot, SiteText } from "@cendol/api-client";
import type { ReactNode } from "react";
import { ColorDot } from "./website-bits";

/*
  The review screen's comparison: the copy waiting for review (or the owner's draft) beside the live copy,
  section by section, with changed rows marked so staff can see at a glance what the owner touched.
*/

const LANGS: { code: keyof SiteText; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "ms", label: "MS" },
  { code: "zh", label: "ZH" },
];

const BUTTONS: Record<string, string> = { whatsapp: "Chat on WhatsApp", call: "Call Us", directions: "Get Directions", email: "Email Us", website: "Visit Our Website" };

interface CompareProps {
  left: SiteSnapshot | null;
  right: SiteSnapshot | null;
  leftLabel: string;
  rightLabel: string;
  media: Record<string, MediaItem>;
  templateName: (key: string) => string;
}

export function WebsiteCompare({ left, right, leftLabel, rightLabel, media, templateName }: CompareProps) {
  const keys: SiteSectionKey[] = [];
  for (const s of [...(left?.sections ?? []), ...(right?.sections ?? [])]) if (!keys.includes(s.key)) keys.push(s.key);
  const find = (copy: SiteSnapshot | null, key: SiteSectionKey) => copy?.sections.find((s) => s.key === key) ?? null;
  const lookChanged = Boolean(left && right && (left.template !== right.template || left.color !== right.color));
  const changedCount = keys.filter((k) => JSON.stringify(find(left, k)) !== JSON.stringify(find(right, k))).length + (lookChanged ? 1 : 0);

  return (
    <section className="website-compare flex flex-col gap-3" aria-labelledby="compare-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="compare-title" className="text-lg font-semibold">
          Compare
        </h2>
        {left && right ? <StatusBadge tone={changedCount ? "warning" : "neutral"}>{changedCount ? `${changedCount} Changed` : "No Changes"}</StatusBadge> : null}
      </div>
      <div className="compare-head hidden grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)] gap-3 text-sm font-semibold text-muted-foreground md:grid">
        <span />
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
      <Row label="Template and Colour" changed={lookChanged} leftLabel={leftLabel} rightLabel={rightLabel}>
        <Look copy={left} templateName={templateName} />
        <Look copy={right} templateName={templateName} />
      </Row>
      {keys.map((key) => {
        const a = find(left, key);
        const b = find(right, key);
        return (
          <Row key={key} label={SECTION_LABELS[key]} changed={Boolean(left && right) && JSON.stringify(a) !== JSON.stringify(b)} leftLabel={leftLabel} rightLabel={rightLabel}>
            <SectionCell section={a} exists={Boolean(left)} media={media} />
            <SectionCell section={b} exists={Boolean(right)} media={media} />
          </Row>
        );
      })}
    </section>
  );
}

function Row({ label, changed, leftLabel, rightLabel, children }: { label: string; changed: boolean; leftLabel: string; rightLabel: string; children: [ReactNode, ReactNode] }) {
  return (
    <div
      className={[
        "compare-row grid gap-3 rounded-lg border p-3 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]",
        changed ? "border-marigold-300 bg-marigold-50/60 dark:border-marigold-800 dark:bg-marigold-950/30" : "",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-start gap-2 text-sm font-semibold md:flex-col">
        {label}
        {changed ? <StatusBadge tone="warning">Changed</StatusBadge> : null}
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-xs font-semibold text-muted-foreground md:hidden">{leftLabel}</p>
        {children[0]}
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-xs font-semibold text-muted-foreground md:hidden">{rightLabel}</p>
        {children[1]}
      </div>
    </div>
  );
}

function Look({ copy, templateName }: { copy: SiteSnapshot | null; templateName: (key: string) => string }) {
  if (!copy) return <Muted>Not published yet</Muted>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      {templateName(copy.template)}
      <ColorDot color={copy.color} withLabel />
    </span>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function Words({ text, label }: { text?: SiteText; label?: string }) {
  const lines = LANGS.filter((l) => text?.[l.code]);
  if (!lines.length) return null;
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      {label ? <span className="text-xs font-semibold text-muted-foreground">{label}</span> : null}
      {lines.map((l) => (
        <p key={l.code} className="break-words whitespace-pre-line">
          <span className="mr-1.5 rounded bg-muted px-1 text-[0.65rem] font-semibold text-muted-foreground">{l.label}</span>
          {text?.[l.code]}
        </p>
      ))}
    </div>
  );
}

function Thumbs({ ids, media }: { ids: (string | undefined)[]; media: Record<string, MediaItem> }) {
  const photos = ids.map((id) => (id ? media[id] : undefined)).filter((m): m is MediaItem => Boolean(m));
  if (!photos.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {photos.map((m) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={m.id} src={m.thumb ?? m.card ?? m.large ?? ""} alt={m.alt} className="size-14 rounded-md object-cover" />
      ))}
    </div>
  );
}

function SectionCell({ section, exists, media }: { section: SiteSection | null; exists: boolean; media: Record<string, MediaItem> }) {
  if (!exists) return <Muted>Not published yet</Muted>;
  if (!section || !section.on) return <Muted>Off</Muted>;
  const d = section.data ?? {};
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-muted-foreground">On · {PAGE_LABELS[section.page] ?? section.page} page</span>
      <Words text={d.heading} label="Heading" />
      <Words text={d.tagline} label="Tagline" />
      <Words text={d.body} />
      <Words text={d.note} label="Note" />
      {d.button ? <p className="text-sm">Button: {BUTTONS[d.button] ?? d.button}</p> : null}
      <Thumbs ids={[d.image, ...(d.images ?? [])]} media={media} />
      {section.key === "offerings" && d.items?.length ? (
        <ul className="flex flex-col gap-1.5 text-sm">
          {d.items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <Thumbs ids={[item.image]} media={media} />
              <span className="min-w-0">
                <span className="font-medium">{item.name?.en ?? "(no name)"}</span>
                {item.price ? <span className="text-muted-foreground"> · {item.price}</span> : null}
                {item.description?.en ? <span className="block text-muted-foreground">{item.description.en}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {section.key === "faq" && d.items?.length ? (
        <ul className="flex flex-col gap-1.5 text-sm">
          {d.items.map((item, i) => (
            <li key={i}>
              <span className="font-medium">{item.question?.en}</span>
              <span className="block text-muted-foreground">{item.answer?.en}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {section.key === "contact" ? <p className="text-sm">Shows: {d.show?.length ? d.show.join(", ") : "every contact on the listing"}</p> : null}
      {["promotions", "hours", "reviews"].includes(section.key) ? <p className="text-sm text-muted-foreground">Filled in automatically from the listing.</p> : null}
    </div>
  );
}
