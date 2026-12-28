"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

interface FoldProps {
  title: string;
  /** What is set now, in a few words, so nobody has to open it to know. */
  summary?: ReactNode;
  /** Something inside needs fixing: opens it, so the message is seen. */
  error?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

/** A form card for options most people never need: closed to one line until someone opens it. */
export function Fold({ title, summary, error = false, disabled, children }: FoldProps) {
  const id = useId();
  const [opened, setOpened] = useState(false);
  const open = opened || error;
  return (
    <section className={["fold panel-card !p-0", error ? "border-destructive" : ""].join(" ")}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpened(!open)} className="fold-button flex w-full items-center gap-3 rounded-xl px-5 py-4 text-left hover:bg-muted/50">
        <span className="min-w-0 flex-1">
          <span className="panel-card-title block">{title}</span>
          {summary ? <span className="fold-summary block truncate text-sm text-muted-foreground">{summary}</span> : null}
        </span>
        <span className="text-sm font-medium text-primary">{open ? "Close" : "Change"}</span>
        <ChevronDown className={["size-4 shrink-0 text-muted-foreground transition-transform", open ? "rotate-180" : ""].join(" ")} aria-hidden />
      </button>
      <fieldset id={id} disabled={disabled} className={open ? "fold-body flex flex-col gap-5 px-5 pt-1 pb-5" : "hidden"}>
        <legend className="sr-only">{title}</legend>
        {children}
      </fieldset>
    </section>
  );
}

/** Whether any error belongs to one of these fields ("translations.ms" also covers "translations.ms.title"). */
export const hasError = (errors: Record<string, string>, ...keys: string[]) =>
  Object.entries(errors).some(([field, text]) => text && keys.some((key) => field === key || field.startsWith(`${key}.`)));
