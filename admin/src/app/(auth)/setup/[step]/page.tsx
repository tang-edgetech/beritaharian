"use client";

import { ChangePasswordForm } from "@/components/account/change-password-form";
import { RecoveryCodes, TwoFactorSetupSteps } from "@/components/account/two-factor-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { setupStepPath, useAuth } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";
import { notFound, useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const STEPS = ["password", "two-factor"] as const;
type Step = (typeof STEPS)[number];

/** Heading block shared by both steps; each step keeps its own page. */
function StepHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="setup-step-heading flex flex-col gap-1">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{eyebrow}</p>
      <h1 className="page-title">{title}</h1>
      <p className="page-description">{children}</p>
    </div>
  );
}

/** First sign-in, step 1: replace the password an admin set. */
function PasswordStep() {
  return (
    <>
      <StepHeading eyebrow="First Sign-In" title="Choose Your Own Password">
        An admin set up your account with a password that only works for this first sign-in. Pick a new one that only you know.
      </StepHeading>
      <ChangePasswordForm variant="page" currentLabel="Password You Were Given" submitLabel="Save My New Password" />
    </>
  );
}

/** Two-step sign-in set-up for accounts where it is mandatory. */
function TwoFactorStep({ onEnabled }: { onEnabled: (codes: string[]) => Promise<void> }) {
  return (
    <>
      <StepHeading eyebrow="Required for Your Account" title="Turn On Two-Step Sign-In">
        Each time you sign in you&apos;ll also enter a code from an app such as Google Authenticator or Microsoft Authenticator. It takes about a minute.
      </StepHeading>
      <TwoFactorSetupSteps variant="page" onEnabled={onEnabled} />
    </>
  );
}

/** Shown once, right after two-step sign-in is turned on. */
function RecoveryCodesStep({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <>
      <StepHeading eyebrow="Two-Step Sign-In Is On" title="Keep Your Recovery Codes">
        Use one of these if you ever can&apos;t open your authenticator app.
      </StepHeading>
      <RecoveryCodes codes={codes} onDone={onDone} doneLabel="I've Saved Them, Open the Admin" />
    </>
  );
}

/**
 * /setup/password and /setup/two-factor: what someone must finish before the admin opens.
 * Each has its own page (outside the admin layout); the address always follows the step that is due.
 */
export default function SetupStepPage() {
  const { step } = useParams<{ step: string }>();
  const router = useRouter();
  const { user, isLoading, hasToken, passwordChangeRequired, twoFactorSetupRequired, refresh, signOut } = useAuth();
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const due = setupStepPath({ passwordChangeRequired, twoFactorSetupRequired });

  useEffect(() => {
    if (isLoading) return;
    if (!hasToken) router.replace("/login");
    // stay put while the recovery codes are on screen; otherwise follow whatever step is due next
    else if (user && !recoveryCodes && due !== `/setup/${step}`) router.replace(due ?? "/dashboard");
  }, [isLoading, hasToken, user, recoveryCodes, due, step, router]);

  if (!STEPS.includes(step as Step)) notFound();

  const ready = !isLoading && user && (recoveryCodes || due === `/setup/${step}`);

  return (
    <section className="setup-step-page flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="back-button -ml-2 self-start text-muted-foreground" onClick={() => void signOut()}>
        <ArrowLeft />
        Sign Out
      </Button>
      {!ready ? (
        <div className="setup-step-loading flex flex-col gap-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="mt-4 h-48 w-full" />
        </div>
      ) : recoveryCodes ? (
        <RecoveryCodesStep codes={recoveryCodes} onDone={() => router.replace("/dashboard")} />
      ) : step === "password" ? (
        <PasswordStep />
      ) : (
        <TwoFactorStep
          onEnabled={async (codes) => {
            setRecoveryCodes(codes);
            await refresh();
          }}
        />
      )}
    </section>
  );
}
