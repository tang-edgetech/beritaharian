import { getServerT, getServerTitleCase } from "@/i18n/server";
import { LEGAL_LINKS } from "@/lib/legal-links";
import { getSiteInfo } from "@/lib/site-info";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import Link from "@/components/site/link";

interface LegalPageProps {
  /** Hyphenated name for the page block, e.g. "privacy-page". */
  name: string;
  title: string;
  lead: string;
  /** Shown as "Last updated …", already in the reader's language; change it whenever the wording changes. */
  updated: string;
  current: (typeof LEGAL_LINKS)[number]["href"];
  children: React.ReactNode;
}

/** Shared frame for the About and legal pages: back link, heading, the text, then who we are and how to reach us. */
export async function LegalPage({ name, title, lead, updated, current, children }: LegalPageProps) {
  const t = await getServerT();
  const tc = await getServerTitleCase();
  return (
    <div className={`${name} legal-page site-container flex flex-col gap-6 py-8`}>
      <Link href="/" className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Home"))}
      </Link>
      <header className="legal-page-header flex flex-col gap-2">
        <h1 className="page-heading">{tc(title)}</h1>
        <p className="page-lead">{lead}</p>
        <p className="legal-page-updated text-sm text-santan-500 dark:text-santan-400">{t("Last updated {date}", { date: updated })}</p>
      </header>
      <nav aria-label={t("About and policies")} className="legal-page-nav flex flex-wrap gap-2">
        {LEGAL_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={link.href === current ? "page" : undefined}
            className={`legal-page-nav-link rounded-full border px-3 py-1 text-sm font-semibold ${
              link.href === current
                ? "is-current border-gula-900 bg-gula-900 text-coconut dark:border-coconut dark:bg-coconut dark:text-gula-900"
                : "border-santan-200 text-santan-700 hover:bg-santan-100 dark:border-santan-700 dark:text-santan-200 dark:hover:bg-santan-800"
            }`}
          >
            {tc(t(link.label))}
          </Link>
        ))}
      </nav>
      <div className="legal-page-body article-body">{children}</div>
      <ContactCard />
    </div>
  );
}

/** Who runs the site, taken from Settings › Company and Settings › General in the admin. */
export async function ContactCard() {
  const info = await getSiteInfo();
  const t = await getServerT();
  const tc = await getServerTitleCase();
  return (
    <section id="contact" className="contact-card flex flex-col gap-3 rounded-card border border-santan-200 p-5 dark:border-santan-700">
      <h2 className="font-display text-lg font-extrabold text-gula-900 dark:text-coconut">{tc(t("Contact us"))}</h2>
      {info.registrationNo || info.businessName !== "Cendol Satay" ? (
        <p className="text-sm text-santan-700 dark:text-santan-200">
          {info.registrationNo
            ? t("Published by {name} (SSM {number}).", { name: info.businessName, number: info.registrationNo })
            : t("Published by {name}.", { name: info.businessName })}
        </p>
      ) : null}
      <ul className="contact-card-list flex flex-col gap-2 text-sm text-santan-700 dark:text-santan-200">
        {info.contactEmail ? (
          <li className="flex items-center gap-2">
            <Mail className="size-4 shrink-0" aria-hidden />
            <a href={`mailto:${info.contactEmail}`} className="font-semibold underline">
              {info.contactEmail}
            </a>
          </li>
        ) : null}
        {info.contactPhone ? (
          <li className="flex items-center gap-2">
            <Phone className="size-4 shrink-0" aria-hidden />
            <a href={`tel:${info.contactPhone.replace(/\s+/g, "")}`} className="font-semibold underline">
              {info.contactPhone}
            </a>
          </li>
        ) : null}
        {info.address ? (
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="whitespace-pre-line">{info.address}</span>
          </li>
        ) : null}
      </ul>
      {!info.contactEmail && !info.contactPhone ? (
        <p className="text-sm text-santan-500 dark:text-santan-400">{t("Contact details will be added here soon.")}</p>
      ) : null}
    </section>
  );
}
