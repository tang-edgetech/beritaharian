"use client";

import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { COLORS, REQUEST_STATUS, SITE_STATE } from "@/lib/websites";
import type { SiteColor, SiteLayoutRequestStatus, SiteState } from "@cendol/api-client";

export function WebsiteTabs() {
  return (
    <RouteTabs
      label="Websites"
      tabs={[
        { href: "/directory/websites", label: "In Review" },
        { href: "/directory/websites/live", label: "Live" },
        { href: "/directory/websites/suspended", label: "Paused" },
        { href: "/directory/websites/all", label: "All" },
        { href: "/directory/websites/requests", label: "Custom Layouts" },
        { href: "/directory/websites/templates", label: "Templates" },
      ]}
    />
  );
}

export function SiteStateBadge({ state }: { state: SiteState }) {
  const info = SITE_STATE[state];
  return <StatusBadge tone={info.tone}>{info.label}</StatusBadge>;
}

export function RequestStatusBadge({ status }: { status: SiteLayoutRequestStatus }) {
  const info = REQUEST_STATUS[status];
  return <StatusBadge tone={info.tone}>{info.label}</StatusBadge>;
}

export function ColorDot({ color, withLabel = false }: { color: SiteColor; withLabel?: boolean }) {
  const info = COLORS[color] ?? COLORS.pandan;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-3 shrink-0 rounded-full border border-black/10 ${info.swatch}`} aria-hidden />
      {withLabel ? <span>{info.label}</span> : <span className="sr-only">{info.label}</span>}
    </span>
  );
}
