import { useIncidentSummary } from "@/lib/civic";
import { useAuth } from "@/lib/auth";
import { useDirectorySummary } from "@/lib/directory";
import { usePendingEvents } from "@/lib/events";
import { useNewsSummary } from "@/lib/news";
import { usePartnerSummary } from "@/lib/partners";
import { useSalesSummary } from "@/lib/sales";
import { BadgeCheck, Banknote, CalendarDays, ClipboardCheck, Globe, Images, Inbox, Megaphone, MessageSquareText, Repeat, Store, Waypoints, type LucideIcon } from "lucide-react";

export interface ToDo {
  href: string;
  icon: LucideIcon;
  count: number;
  /** after the number: "report to check" / "reports to check" */
  one: string;
  many: string;
  /** what to do about it, in one plain sentence */
  help: string;
}

/** Everything waiting for this person, most urgent first. Only what their role lets them act on. */
export function useToDo(): { items: ToDo[]; loading: boolean; failed: boolean } {
  const { can } = useAuth();
  const checksNews = can("news.verify") || can("news.publish");
  const incidents = useIncidentSummary();
  const news = useNewsSummary(checksNews);
  const events = usePendingEvents();
  const directory = useDirectorySummary();
  const sales = useSalesSummary();
  const partners = usePartnerSummary();
  const d = directory.data;
  const s = sales.data;
  const finance = can("billing.view");
  const sites = can("sites.manage");

  const all: (ToDo | false)[] = [
    can("incidents.verify") && { href: "/incidents/queue/check", icon: Inbox, count: incidents.data?.to_check ?? 0, one: "report to check", many: "reports to check", help: "A reader reported something. Look at it and decide if it is true." },
    checksNews && { href: "/news/review", icon: ClipboardCheck, count: (can("news.verify") ? (news.data?.to_verify ?? 0) : 0) + (can("news.publish") ? (news.data?.to_publish ?? 0) : 0), one: "story to check", many: "stories to check", help: "Check the facts, then publish or send it back." },
    can("events.manage") && { href: "/events/review", icon: CalendarDays, count: events.data ?? 0, one: "event to check", many: "events to check", help: "A business sent in an event. Publish it or send it back." },
    can("directory.claims") && { href: "/directory/businesses?status=pending", icon: Store, count: d?.new_places ?? 0, one: "new business to approve", many: "new businesses to approve", help: "Suggested by readers. Approve the real ones." },
    can("directory.claims") && { href: "/directory/claims", icon: BadgeCheck, count: d?.claims ?? 0, one: "owner asking to manage a business", many: "owners asking to manage a business", help: "Check their SSM number or document, then decide." },
    can("reviews.moderate") && { href: "/reviews", icon: MessageSquareText, count: d?.reviews_to_check ?? 0, one: "review to check", many: "reviews to check", help: "Look at the receipt, then approve or send it back." },
    can("reviews.moderate") && { href: "/reviews/reported", icon: MessageSquareText, count: d?.reported_reviews ?? 0, one: "review someone complained about", many: "reviews someone complained about", help: "Keep it or take it down." },
    can("directory.photos") && { href: "/directory/photos", icon: Images, count: d?.photos_to_check ?? 0, one: "visitor photo to check", many: "visitor photos to check", help: "Make sure it shows the right business." },
    sites && { href: "/directory/websites", icon: Globe, count: d?.websites_to_review ?? 0, one: "business website to check", many: "business websites to check", help: "Look it over before it goes live." },
    can("directory.manage") && { href: "/directory/businesses?website=waiting", icon: Globe, count: d?.website_links_to_check ?? 0, one: "website link to check", many: "website links to check", help: "Open the link and make sure it is really theirs." },
    sites && { href: "/directory/websites/requests", icon: Globe, count: d?.layout_requests ?? 0, one: "custom website request", many: "custom website requests", help: "Send a price, or build it once it is paid." },
    can("placements.manage") && { href: "/billing/promotions/review", icon: Megaphone, count: s?.bookings_to_check ?? 0, one: "advert booking to check", many: "advert bookings to check", help: "Check the dates and wording, then approve." },
    finance && { href: "/billing/online/review", icon: Banknote, count: s?.online_to_review ?? 0, one: "online payment to sort out", many: "online payments to sort out", help: "The money came in but could not be matched to an invoice." },
    finance && { href: "/billing/subscriptions/renewal-unpaid", icon: Repeat, count: s?.subscriptions_past_due ?? 0, one: "plan not paid yet", many: "plans not paid yet", help: "The renewal is late. You may want to remind the owner." },
    can("partners.manage") && { href: "/partners", icon: Waypoints, count: (partners.data?.feed_errors ?? 0) + (partners.data?.failed_webhooks ?? 0), one: "partner connection problem", many: "partner connection problems", help: "Something could not be sent or received." },
  ];
  const queries = [incidents, news, events, directory, sales, partners];
  return {
    items: all.filter((item): item is ToDo => Boolean(item) && (item as ToDo).count > 0),
    loading: queries.some((q) => q.isLoading),
    failed: queries.some((q) => q.isError),
  };
}
