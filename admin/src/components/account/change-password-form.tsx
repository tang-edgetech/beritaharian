"use client";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { ApiError, type MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

interface ChangePasswordFormProps {
  /** "card" sits among other panels on My account; "page" is the first-sign-in page with the fields stacked. */
  variant?: "card" | "page";
  /** Label for the current password, e.g. "Password you were given". */
  currentLabel?: string;
  submitLabel?: string;
  onChanged?: () => void | Promise<void>;
}

/** Current password, new password and the new one again. Changing it signs out every other device. */
export function ChangePasswordForm({ variant = "card", currentLabel = "Current Password", submitLabel = "Change Password", onChanged }: ChangePasswordFormProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const result = await api.put<MessageResponse>("account/password", { current_password: current, password: next, password_confirmation: again });
      notify.success(result.message);
      setCurrent("");
      setNext("");
      setAgain("");
      void queryClient.invalidateQueries({ queryKey: ["sessions"] });
      // clears the "choose your own password" step, if it was showing
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      await onChanged?.();
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION_FAILED") {
        setErrors({ current: e.fieldError("current_password") ?? "", next: e.fieldError("password") ?? "" });
      } else notify.error(e);
    } finally {
      setBusy(false);
    }
  }

  const page = variant === "page";

  return (
    <form className={page ? "change-password-form flex flex-col gap-5" : "change-password-form panel-card flex flex-col gap-5"} onSubmit={submit}>
      {page ? null : (
        <div>
          <h2 className="panel-card-title">Password</h2>
          <p className="panel-card-description">Changing it signs you out on every other device.</p>
        </div>
      )}
      <div className={page ? "change-password-fields flex flex-col gap-5" : "change-password-fields grid gap-5 sm:grid-cols-3"}>
        <FormField id="password-current" label={currentLabel} error={errors.current}>
          <PasswordInput id="password-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} aria-invalid={Boolean(errors.current)} required />
        </FormField>
        <FormField id="password-new" label="New Password" error={errors.next} hint="At least 10 characters.">
          <PasswordInput id="password-new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={Boolean(errors.next)} required />
        </FormField>
        <FormField id="password-again" label="Type It Again" error={again && again !== next ? "The two new passwords don't match." : undefined}>
          <PasswordInput id="password-again" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={Boolean(again && again !== next)} required />
        </FormField>
      </div>
      <div className={page ? "flex flex-col" : "flex justify-end"}>
        <Button type="submit" size={page ? "lg" : "default"} disabled={busy || !current || !next || next !== again}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
