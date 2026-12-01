import { LegalPage } from "@/components/site/legal-page";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About us",
  description: "Who runs Cendol Satay, what we do for Melaka, and how the site pays for itself.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <LegalPage
      name="about-page"
      title="About Cendol Satay"
      lead="Melaka news you can trust, places worth the trip, and a way to tell us what's happening on your street."
      updated="1 December 2026"
      current="/about"
    >
      <h2>What we do</h2>
      <ul>
        <li>
          <strong>News.</strong> Local stories, checked by a second person before they go live. Read{" "}
          <Link href="/standards">how we check stories</Link>.
        </li>
        <li>
          <strong>Peta Melaka.</strong> Places to eat, shop and visit across Melaka. Reviews only count when the writer shows they were there.
        </li>
        <li>
          <strong>Community reports.</strong> Readers tell us about floods, road damage, scams and more. Our team checks each one before anything is shown
          as a public alert.
        </li>
      </ul>

      <h2>How the site pays for itself</h2>
      <p>
        Businesses can choose a paid plan for extra photos and visit stats, or book a sponsored spot. Paid spots always carry a &ldquo;Sponsored&rdquo;
        label. Paying never moves a place up in the normal list, never hides a review, and never changes what our newsroom writes.
      </p>

      <h2>Tell us something</h2>
      <p>
        Spotted a mistake? Email us with the link and what&apos;s wrong. Something happening near you? <Link href="/report">Send a report</Link>. Own a
        business? Find it on <Link href="/places">Peta Melaka</Link> and claim it.
      </p>
    </LegalPage>
  );
}
