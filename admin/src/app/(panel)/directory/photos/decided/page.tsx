"use client";

import { PhotoListing, PhotoTabs } from "@/components/directory/photo-listing";
import { PageHeader } from "@/components/page-header";

export default function DecidedPhotosPage() {
  return (
    <>
      <PageHeader back="/directory/photos" backLabel="Waiting Photos" title="Visitor Photos" description="Photos that were approved or turned down." />
      <PhotoTabs />
      <PhotoListing decided />
    </>
  );
}
