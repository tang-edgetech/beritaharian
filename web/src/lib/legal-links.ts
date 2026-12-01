import { msg } from "@/i18n/translate";

/** Links between the About, Standards, Privacy and Terms pages (footer and the pages themselves). */
export const LEGAL_LINKS = [
  { href: "/about", label: msg("About us") },
  { href: "/standards", label: msg("Editorial standards") },
  { href: "/privacy", label: msg("Privacy notice") },
  { href: "/terms", label: msg("Terms of use") },
] as const;
