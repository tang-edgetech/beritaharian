import { PartnerForm } from "@/components/partners/partner-form";
import { PageHeader } from "@/components/page-header";

export default function CreatePartnerPage() {
  return (
    <>
      <PageHeader back="/partners" backLabel="Partners" title="Add a Partner" description="After saving, make a key for them. They can't call us until their server IP addresses are allowed." />
      <PartnerForm />
    </>
  );
}
