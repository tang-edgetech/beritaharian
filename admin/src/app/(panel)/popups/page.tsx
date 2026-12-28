"use client";

import { PageHeader } from "@/components/page-header";
import { PopupListing } from "@/components/popups/popup-listing";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

export default function PopupsPage() {
  return (
    <>
      <PageHeader
        title="Landing Popups"
        description="Picture adverts or short notices that open over the website. Each has its own look, transition, timing, pages and how-often rules. Only one opens on a page: the highest priority one that fits."
        actions={
          <Button asChild>
            <Link href="/popups/create">
              <Plus />
              Add Popup
            </Link>
          </Button>
        }
      />
      <PopupListing />
    </>
  );
}
