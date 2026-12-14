"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/notify";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

export interface ShownSecret {
  title: string;
  description: string;
  value: string;
}

/** Shows a key or signing secret once, with a copy button. It can't be seen again after closing. */
export function SecretDialog({ secret, onClose }: { secret: ShownSecret | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.value);
      setCopied(true);
      notify.success("Copied.");
    } catch {
      notify.info("Your browser blocked copying. Select the text and copy it instead.");
    }
  }

  return (
    <AlertDialog
      open={secret !== null}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false);
          onClose();
        }
      }}
    >
      <AlertDialogContent className="secret-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>{secret?.title}</AlertDialogTitle>
          <AlertDialogDescription>{secret?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="secret-dialog-value flex items-center gap-2 rounded-lg border bg-muted p-2">
          <code className="min-w-0 flex-1 font-mono text-xs break-all select-all">{secret?.value}</code>
          <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0">
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <AlertDialogFooter>
          <AlertDialogAction
            onClick={() => {
              setCopied(false);
              onClose();
            }}
          >
            {copied ? "Done" : "I Have Saved It"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
