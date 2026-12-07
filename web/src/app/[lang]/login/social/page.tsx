import type { Metadata } from "next";
import { Suspense } from "react";
import { SocialReturn } from "./social-return";

export const metadata: Metadata = { robots: { index: false } };

/** Where Google, Facebook and Apple sign-ins come back to (see SocialAuthController in the API). */
export default function SocialSignInReturnPage() {
  return (
    <Suspense fallback={null}>
      <SocialReturn />
    </Suspense>
  );
}
