"use client";

import { BannerListing, BannerTabs } from "@/components/banners/banner-listing";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

export default function BannersPage() {
  return (
    <>
      <PageHeader
        title="Banner slider"
        description="Picture banners at the top of the home page. Each one can open a page or website, start a WhatsApp chat, or write an e-mail."
        actions={
          <Button asChild>
            <Link href="/banners/create">
              <Plus />
              Add banner
            </Link>
          </Button>
        }
      />
      <BannerTabs />
      <BannerListing />
    </>
  );
}
