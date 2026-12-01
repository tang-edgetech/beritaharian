import { LegalPage } from "@/components/site/legal-page";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Cendol Satay: accounts, reviews, reports, business plans and our stories.",
  alternates: { canonical: "/terms" },
};

/* Plain-language terms. Have them reviewed by a lawyer before launch. */
export default function TermsPage() {
  return (
    <LegalPage
      name="terms-page"
      title="Terms of use"
      lead="The ground rules for using Cendol Satay, in plain words."
      updated="1 December 2026"
      current="/terms"
    >
      <p>By using this website or the Cendol Satay app you agree to these terms. If you don&apos;t agree, please don&apos;t use them.</p>

      <h2 id="accounts">Your account</h2>
      <ul>
        <li>One account per person, with your real name and an email you use. You must be 13 or older.</li>
        <li>Keep your password to yourself. You are responsible for what is done with your account.</li>
        <li>We may suspend an account that breaks these terms, and we&apos;ll tell you why.</li>
      </ul>

      <h2 id="posting">What you send us</h2>
      <ul>
        <li>Reviews must be about a real visit and your own experience. No fake reviews, paid reviews, or reviews of your own business or a rival.</li>
        <li>
          Reports must be true as far as you know. Don&apos;t send anything you know is false; a false report to the police is an offence.
        </li>
        <li>No abuse, hate, threats, personal details of others, or anything illegal.</li>
        <li>
          Only send photos and files you took or have the right to share. You keep ownership; you let us show reviews and photos on Cendol Satay and use
          reports as our <Link href="/standards#reports">standards</Link> describe.
        </li>
        <li>We can hold, edit out personal details from, or remove anything that breaks these rules.</li>
      </ul>

      <h2 id="businesses">Businesses</h2>
      <ul>
        <li>Claim only a business you own or manage. We check claims and may ask for an SSM certificate.</li>
        <li>Owners can reply to reviews but can&apos;t delete them. Keep replies polite.</li>
        <li>
          Plans and sponsored spots are billed by invoice. They start when payment is confirmed. Unpaid renewals keep their extras for 7 days, then the
          listing goes back to the free plan.
        </li>
        <li>Sponsored spots are always labelled. We can turn down any booking.</li>
      </ul>

      <h2 id="content">Our stories and pictures</h2>
      <p>
        Stories, photos and the site&apos;s design belong to Cendol Satay or the people who license them to us. Share links freely; please don&apos;t copy
        whole stories or photos without asking. Map data is © OpenStreetMap contributors.
      </p>

      <h2 id="limits">Limits</h2>
      <p>
        We work hard to be accurate, but news changes and places change their hours. Alerts are for information only:{" "}
        <strong>in an emergency, call 999</strong>. We aren&apos;t responsible for losses from relying on the site, as far as the law allows.
      </p>

      <h2 id="changes">Changes and the law</h2>
      <p>
        We may update these terms; the date at the top shows the latest version, and we&apos;ll email you about important changes. These terms are under
        the laws of Malaysia.
      </p>
    </LegalPage>
  );
}
