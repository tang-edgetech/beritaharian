"use client";

import { BannerListing, BannerTabs } from "@/components/banners/banner-listing";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

/** Promotions pinned to news sections (e.g. an event on the Events page): when they run, views, taps and tap rate. */
export default function PinnedBannersPage() {
  return (
    <>
      <PageHeader
        back="/banners"
        backLabel="Home Banners"
        title="Pinned on Sections"
        description="Promotions at the top of a news section, such as a customer's event on Events, for a set period. Watch views, taps and tap rate; they stop by themselves at their end date."
        actions={
          <Button asChild>
            <Link href="/banners/create?pinned=1">
              <Plus />
              Add Pinned Promotion
            </Link>
          </Button>
        }
      />
      <BannerTabs />
      <BannerListing pinnedOnly />
    </>
  );
}
