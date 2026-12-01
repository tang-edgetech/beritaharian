import { LegalPage } from "@/components/site/legal-page";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "What personal details Cendol Satay keeps, why, for how long, who sees them and how to get a copy or close your account.",
  alternates: { canonical: "/privacy" },
};

/*
  Privacy notice under Malaysia's Personal Data Protection Act 2010.
  Keep it true to what the code does (retention periods, providers). The Act asks for the notice in
  Bahasa Melayu as well as English: add the BM version before launch, and have both reviewed by a lawyer.
*/
export default function PrivacyPage() {
  return (
    <LegalPage
      name="privacy-page"
      title="Privacy notice"
      lead="What we keep about you, why, for how long, and how to get a copy or close your account."
      updated="1 December 2026"
      current="/privacy"
    >
      <p>
        This notice is given under Malaysia&apos;s Personal Data Protection Act 2010. It covers this website and the Cendol Satay app. The company named
        under &ldquo;Contact us&rdquo; is responsible for your details.
      </p>

      <h2 id="what">What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> name, email, and phone if you add it; your password (stored scrambled, never readable); two-step sign-in
          settings.
        </li>
        <li>
          <strong>Signing in:</strong> the date, your internet (IP) address and browser or phone type, so we can spot sign-ins that aren&apos;t you.
        </li>
        <li>
          <strong>Reviews:</strong> what you write, your photos, and either a check-in (your location at that moment) or a receipt photo.
        </li>
        <li id="reports">
          <strong>Community reports:</strong> the map pin, the time, what you write, the files you add (with the camera details inside them), your IP
          address, and messages with our verifiers.
        </li>
        <li>
          <strong>Businesses:</strong> claim documents such as an SSM certificate, the details you add to your listing, invoices and payment slips.
        </li>
        <li>
          <strong>The app:</strong> a notification token for your phone and which alerts you asked for.
        </li>
      </ul>
      <p>
        &ldquo;Near me&rdquo; uses your location only in your browser or phone to sort the list. It is not saved and never put in a link.
      </p>

      <h2 id="why">Why we use it</h2>
      <ul>
        <li>To run your account, keep it secure and send the codes and emails you need.</li>
        <li>To check reviews, reports and claims before anything is shown.</li>
        <li>To bill businesses for plans and sponsored spots, and keep the records the law requires.</li>
        <li>To find and fix problems with the site and stop abuse.</li>
      </ul>
      <p>We don&apos;t sell your details, and we don&apos;t use advertising or tracking cookies.</p>

      <h2 id="public">What other people can see</h2>
      <p>
        Your reviews show with your name. On a community report you can choose to hide your name from the public. Public alerts use our own words and
        blurred photos, never your words, files or contact details. Our verifiers can always see who sent a report, so they can ask you about it.
      </p>

      <h2 id="sharing">Who else sees it</h2>
      <ul>
        <li>
          <strong>Police and authorities</strong>, when a report needs it and the law allows. Every handover is recorded with the officer&apos;s name and
          police report number.
        </li>
        <li>
          <strong>Services that run the site for us:</strong> our web host, our email provider, Cloudflare (the &ldquo;I am human&rdquo; check), Expo
          (app notifications), our error-reporting service (crash details without your name), and the map tile provider (OpenStreetMap), which sees your
          IP address when the map loads. Some of them store data outside Malaysia.
        </li>
      </ul>

      <h2 id="how-long">How long we keep it</h2>
      <ul>
        <li>Receipt photos from reviews: deleted 90 days after they are checked.</li>
        <li>Files from reports that are rejected or withdrawn: deleted after 180 days, unless they were handed to the police.</li>
        <li>Invoices and payment records: 7 years, as Malaysian tax law requires.</li>
        <li>Everything else: while your account is open. When you close it, your details are wiped straight away.</li>
        <li>Encrypted backups: wiped details disappear from them within about six months as old backups are deleted.</li>
      </ul>

      <h2 id="rights">Your choices</h2>
      <ul>
        <li>
          <strong>See your details:</strong> download a copy any time from{" "}
          <Link href="/account/privacy">Account › Privacy and your data</Link>.
        </li>
        <li>
          <strong>Correct them:</strong> change your name, email and phone under <Link href="/account">Account</Link>.
        </li>
        <li>
          <strong>Close your account:</strong> also in Account › Privacy. Your details are wiped and your reviews come down. Reports our team is already
          handling stay with them, without your name.
        </li>
        <li>
          <strong>Stop notifications:</strong> in the app&apos;s Account tab, or in your phone&apos;s settings.
        </li>
      </ul>
      <p>
        You must give your name and email to have an account; without them we can&apos;t verify you or keep the site safe. If you&apos;re unhappy with how
        we handle your details, contact us first. You can also complain to the Personal Data Protection Commissioner (Jabatan Perlindungan Data Peribadi).
      </p>

      <h2 id="security">Keeping it safe</h2>
      <p>
        Everything travels encrypted (HTTPS). Report files are kept private and every time staff open one it is recorded. Staff must use two-step
        sign-in, and backups are encrypted.
      </p>

      <h2 id="storage">Cookies and storage</h2>
      <p>
        We keep your sign-in in your browser&apos;s storage so you stay signed in. Cloudflare&apos;s &ldquo;I am human&rdquo; check may set a cookie to
        tell people from bots. There are no advertising or tracking cookies.
      </p>

      <h2 id="changes">Changes</h2>
      <p>If we change this notice, we&apos;ll update the date at the top, and tell you by email when the change matters.</p>
    </LegalPage>
  );
}
