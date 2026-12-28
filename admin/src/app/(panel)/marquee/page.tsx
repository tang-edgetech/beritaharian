"use client";

import { MarqueeListing, MarqueeTabs } from "@/components/marquee/marquee-listing";
import { MarqueeVisibility } from "@/components/marquee/marquee-visibility";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

export default function MarqueePage() {
  return (
    <>
      <PageHeader
        title="Moving Text"
        description="Short lines that run under the site header on every page: urgent notices, hot deals and limited offers. Urgent lines run first."
        actions={
          <Button asChild>
            <Link href="/marquee/create">
              <Plus />
              Add Line
            </Link>
          </Button>
        }
      />
      <MarqueeVisibility />
      <MarqueeTabs />
      <MarqueeListing />
    </>
  );
}
