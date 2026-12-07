"use client";

import { PhotoListing, PhotoTabs } from "@/components/directory/photo-listing";
import { PageHeader } from "@/components/page-header";

export default function VisitorPhotosPage() {
  return (
    <>
      <PageHeader title="Visitor Photos" description="Photos readers sent for places. Each one already passed the size, sharpness and light checks; make sure it shows the right place and nothing private." />
      <PhotoTabs />
      <PhotoListing />
    </>
  );
}
