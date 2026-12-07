"use client";

import { BannerForm } from "@/components/banners/banner-form";
import { PageHeader } from "@/components/page-header";

export default function CreateBannerPage() {
  return (
    <>
      <PageHeader back="/banners" backLabel="Banner slider" title="Add a banner" description="New banners go to the end of the slider. Change the order in “Slider order”." />
      <BannerForm />
    </>
  );
}
