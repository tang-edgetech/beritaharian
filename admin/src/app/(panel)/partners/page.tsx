"use client";

import { PartnerListing, PartnerTabs } from "@/components/partners/partner-listing";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

export default function PartnersPage() {
  return (
    <>
      <PageHeader
        title="Partners"
        description="Other platforms on our Partner API: news sites that read our stories, alerts and places, or send us theirs. Each has its own keys and may only call from the IP addresses you allow."
        actions={
          <Button asChild>
            <Link href="/partners/create">
              <Plus />
              Add Partner
            </Link>
          </Button>
        }
      />
      <PartnerTabs />
      <PartnerListing />
    </>
  );
}
