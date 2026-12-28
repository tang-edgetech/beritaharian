"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import type { MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

const KEY = ["marquee-visibility"];

/** One switch for the whole marquee on the public site. The lines and their dates stay as they are. */
export function MarqueeVisibility() {
  const confirm = useConfirm();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<{ data: { enabled: boolean } }>("admin/marquee/visibility").then((r) => r.data.enabled),
  });
  const enabled = query.data ?? true;

  async function change(next: boolean) {
    if (!next) {
      const ok = await confirm({
        title: "Hide the Moving Text?",
        description: "The strip under the header disappears from every page of the public site. Your lines are kept, and you can switch it back on any time.",
        confirmLabel: "Hide It",
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const r = await api.put<MessageResponse>("admin/marquee/visibility", { enabled: next });
      client.setQueryData(KEY, next);
      notify.success(r.message);
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="marquee-visibility mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor="marquee-visible" className="font-semibold">
          Show the Moving Text on the Website
        </label>
        <p className="text-sm text-muted-foreground">
          {enabled ? "On: live lines run under the header on every page." : "Off: the strip is hidden everywhere. Lines below are kept but not shown."}
        </p>
      </div>
      <Switch id="marquee-visible" checked={enabled} disabled={busy || query.isLoading} onCheckedChange={change} />
    </div>
  );
}
