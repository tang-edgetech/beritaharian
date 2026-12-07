import { BannerForm } from "@/components/banners/banner-form";
import { PageHeader } from "@/components/page-header";

/** ?pinned=1 starts it as a promotion pinned to a news section. */
export default async function CreateBannerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const pinned = (await searchParams).pinned === "1";
  return (
    <>
      <PageHeader
        back={pinned ? "/banners/pinned" : "/banners"}
        backLabel={pinned ? "Pinned on Sections" : "Home Banners"}
        title={pinned ? "Add a Pinned Promotion" : "Add a Banner"}
        description={pinned ? "Pinned to the top of one news section, e.g. a customer's event on Events. Set the end date so it stops by itself." : "New banners go to the end of their level. Change the order under “Order”."}
      />
      <BannerForm startPinned={pinned} />
    </>
  );
}
