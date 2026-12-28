"use client";

import { MarqueeForm } from "@/components/marquee/marquee-form";
import { PageHeader } from "@/components/page-header";

export default function CreateMarqueeLinePage() {
  return (
    <>
      <PageHeader back="/marquee" backLabel="Moving Text" title="Add Moving Text" description="New lines run at the end. Change the order under “Running order”." />
      <MarqueeForm />
    </>
  );
}
