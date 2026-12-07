"use client";

import { BannerForm } from "@/components/banners/banner-form";
import { PageHeader } from "@/components/page-header";

export default function CreateBannerPage() {
  return (
    <>
      <PageHeader back="/banners" backLabel="Home banners" title="Add a banner" description="New banners go to the end of their level. Change the order under “Order”." />
      <BannerForm />
    </>
  );
}
