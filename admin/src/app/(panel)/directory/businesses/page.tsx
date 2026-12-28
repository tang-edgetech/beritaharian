"use client";

import { StatTile } from "@/components/billing/money-text";
import { BusinessListing } from "@/components/directory/business-listing";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useDirectorySummary } from "@/lib/directory";
import { Globe, Plus } from "lucide-react";
import Link from "next/link";

export default function PlacesPage() {
  const { can } = useAuth();
  const summary = useDirectorySummary();
  const s = summary.data;

  return (
    <>
      <PageHeader
        title="All Businesses"
        description="Every business and place on the website. Readers' suggestions wait here for approval."
        actions={
          can("directory.manage") ? (
            <Button asChild>
              <Link href="/directory/businesses/create">
                <Plus />
                Add a Business
              </Link>
            </Button>
          ) : null
        }
      />
      {s ? (
        <div className="directory-summary grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/directory/businesses?status=active" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
            <StatTile label="On the Map">{s.places}</StatTile>
          </Link>
          {can("directory.claims") ? (
            <>
              <Link href="/directory/businesses?status=pending" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
                <StatTile label="Waiting for Approval" tone={s.new_places ? "warning" : undefined}>
                  {s.new_places}
                </StatTile>
              </Link>
              <Link href="/directory/claims" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
                <StatTile label="Ownership Claims" tone={s.claims ? "warning" : undefined}>
                  {s.claims}
                </StatTile>
              </Link>
            </>
          ) : null}
          {can("reviews.moderate") ? (
            <Link href="/reviews" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
              <StatTile label="Reviews to Check" tone={s.reviews_to_check ? "warning" : undefined}>
                {s.reviews_to_check}
                {s.reported_reviews ? <span className="ml-2 text-sm font-semibold text-red-700 dark:text-red-300">{s.reported_reviews} reported</span> : null}
              </StatTile>
            </Link>
          ) : null}
          {can("directory.manage") && s.website_links_to_check ? (
            <Link
              href="/directory/businesses?website=waiting"
              className="directory-website-links col-span-full flex items-center gap-3 rounded-xl border border-marigold-300 bg-marigold-50 px-4 py-3 text-sm hover:bg-marigold-100 dark:border-marigold-800 dark:bg-marigold-900/30 dark:hover:bg-marigold-900/50"
            >
              <Globe className="size-4 shrink-0" />
              <span className="flex-1">
                {s.website_links_to_check === 1 ? "1 owner added a website link" : `${s.website_links_to_check} owners added website links`}. Open each one, then approve it so it shows as the Official Website button.
              </span>
              <span className="font-medium underline underline-offset-4">Check Links</span>
            </Link>
          ) : null}
        </div>
      ) : null}
      <BusinessListing />
    </>
  );
}
