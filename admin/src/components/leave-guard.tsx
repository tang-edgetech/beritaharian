"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Put inside a form: asks before unsaved work is lost, whether by a link in the admin or by closing the page.
 * It notices typing by itself; a form that tracks its own changes passes `dirty`.
 */
export function LeaveGuard({ dirty }: { dirty?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const touched = useRef(false);
  const confirm = useConfirm();
  const router = useRouter();

  useEffect(() => {
    if (dirty !== undefined) touched.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const form = dirty === undefined ? ref.current?.closest("form") : null;
    const touch = () => {
      touched.current = true;
    };
    const closing = (event: BeforeUnloadEvent) => {
      if (touched.current) event.preventDefault();
    };
    const leaving = async (event: MouseEvent) => {
      if (!touched.current || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a");
      if (!link?.href || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      if (await confirm({ title: "Leave Without Saving?", description: "What you changed on this page will be lost.", confirmLabel: "Leave", cancelLabel: "Keep Editing", danger: true })) {
        touched.current = false;
        router.push(link.pathname + link.search + link.hash);
      }
    };
    form?.addEventListener("input", touch);
    form?.addEventListener("change", touch);
    window.addEventListener("beforeunload", closing);
    // before the router's own handler
    document.addEventListener("click", leaving, true);
    return () => {
      form?.removeEventListener("input", touch);
      form?.removeEventListener("change", touch);
      window.removeEventListener("beforeunload", closing);
      document.removeEventListener("click", leaving, true);
    };
  }, [dirty, confirm, router]);

  return <span ref={ref} hidden />;
}
