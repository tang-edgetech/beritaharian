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
        title="Home Banners"
        description="Picture banners on the home page. Premium: the top slider. Standard: cards under the top stories. Basic: Promotions tiles. Each can open a page or website, start a WhatsApp chat, or write an e-mail."
        actions={
          <Button asChild>
            <Link href="/banners/create">
              <Plus />
              Add Banner
            </Link>
          </Button>
        }
      />
      <BannerTabs />
      <BannerListing />
    </>
  );
}
