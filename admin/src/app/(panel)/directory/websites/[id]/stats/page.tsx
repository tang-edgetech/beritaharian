"use client";

import { PageHeader } from "@/components/page-header";
import { WebsiteStatsView } from "@/components/websites/website-stats-view";
import { api } from "@/lib/api";
import type { AdminSiteDetail } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

/** One business website's statistics: visits, button taps and most-viewed sections. */
export default function WebsiteStatsPage() {
  const { id } = useParams<{ id: string }>();
  const site = useQuery({
    queryKey: ["directory-website", id],
    queryFn: () => api.get<{ data: AdminSiteDetail }>(`admin/directory/sites/${id}`).then((r) => r.data),
  });

  return (
    <div className="website-stats-page flex flex-col gap-6">
      <PageHeader
        back={`/directory/websites/${id}`}
        backLabel="Website"
        title={site.data?.business?.name ? `${site.data.business.name}: Statistics` : "Website Statistics"}
        description="Visits and taps on the WhatsApp, call and directions buttons, counted by day. No visitor details are kept."
      />
      <WebsiteStatsView siteId={id} />
    </div>
  );
}
