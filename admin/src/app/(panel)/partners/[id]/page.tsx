import { redirect } from "next/navigation";

export default async function PartnerPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/partners/${(await params).id}/details`);
}
