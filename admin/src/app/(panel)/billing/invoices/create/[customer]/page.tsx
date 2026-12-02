"use client";

import { CreateInvoiceView } from "@/components/billing/create-invoice-view";
import { useParams } from "next/navigation";

export default function CreateInvoiceForCustomerPage() {
  const { customer } = useParams<{ customer: string }>();
  return <CreateInvoiceView customerId={customer} />;
}
