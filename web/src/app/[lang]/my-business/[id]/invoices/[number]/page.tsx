import { InvoiceView } from "@/components/business/invoice-view";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Invoice")), robots: { index: false } };
}

/** One invoice for a place the reader manages. This address is used in invoice emails. */
export default function BusinessInvoicePage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <InvoiceView />
    </Suspense>
  );
}
