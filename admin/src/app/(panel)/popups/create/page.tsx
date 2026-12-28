import { PageHeader } from "@/components/page-header";
import { PopupForm } from "@/components/popups/popup-form";

export default function CreatePopupPage() {
  return (
    <>
      <PageHeader back="/popups" backLabel="Landing Popups" title="Add a Popup" description="Set what it says, how it looks and moves, when it opens and how often. The preview plays it as readers will see it." />
      <PopupForm />
    </>
  );
}
