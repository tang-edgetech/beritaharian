import { LegalPage } from "@/components/site/legal-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Editorial standards",
  description: "How Cendol Satay checks stories, labels them, corrects mistakes and keeps sponsors apart from the news.",
  alternates: { canonical: "/standards" },
};

export default function StandardsPage() {
  return (
    <LegalPage
      name="standards-page"
      title="Editorial standards"
      lead="How we check stories before you read them, and what we do when we get something wrong."
      updated="1 December 2026"
      current="/standards"
    >
      <h2 id="checking">Every story is checked by a second person</h2>
      <p>
        A journalist writes the story and lists the sources. A different person, our verifier, checks the facts before an editor publishes it. Nobody
        checks their own story.
      </p>

      <h2 id="labels">What the labels mean</h2>
      <ul>
        <li>
          <strong>Verified:</strong> the facts were checked before publishing.
        </li>
        <li>
          <strong>Developing:</strong> urgent news we put out first because people need to know now. We are still checking, and the story will change.
        </li>
        <li>
          <strong>Corrected:</strong> we changed a fact after publishing. The note at the end says what changed and when.
        </li>
      </ul>

      <h2 id="sources">Sources</h2>
      <p>
        We name our sources where we can and link to official statements and documents. When someone can only speak to us without their name, an editor
        must know who they are and agree it is needed.
      </p>

      <h2 id="corrections">Corrections</h2>
      <p>
        If we get a fact wrong, we fix it and say so under the story. We don&apos;t quietly edit facts. Small fixes like spelling don&apos;t get a note.
        To report a mistake, email us with the link and what&apos;s wrong; we reply within two working days.
      </p>

      <h2 id="reports">Community reports and alerts</h2>
      <p>
        Reports from readers are never published as they are. Our verifiers check each one, and a public alert is written in our own words, with faces and
        number plates blurred. We never show who sent a report.
      </p>

      <h2 id="independence">Sponsors and the news</h2>
      <p>
        Businesses can pay for a sponsored spot, always labelled &ldquo;Sponsored&rdquo;. Sponsors don&apos;t see stories before they are published and
        can&apos;t ask us to change or remove one. Paid plans never change the order of places or reviews.
      </p>

      <h2 id="reviews">Reviews of places</h2>
      <p>
        A review counts only with proof of a visit: a check-in at the place or a receipt photo our team looks at. Owners can reply to reviews but
        can&apos;t delete them. We take down reviews that are fake, abusive or off-topic.
      </p>
    </LegalPage>
  );
}
