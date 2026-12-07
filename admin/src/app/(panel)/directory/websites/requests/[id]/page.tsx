"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { useReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { RequestStatusBadge, SiteStateBadge } from "@/components/websites/website-bits";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { ApiError, type AdminSiteLayoutRequest, type MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleX, Loader2, Receipt, Send } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** One custom layout request: read it, send a quote, then mark it done once paid and built, or decline it. */
export default function LayoutRequestPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [askReason, reasonDialog] = useReasonDialog();
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["website-layout-request", id],
    queryFn: () => api.get<{ data: AdminSiteLayoutRequest }>(`admin/directory/site-requests/${id}`).then((r) => r.data),
  });

  async function act(key: string, request: () => Promise<MessageResponse>) {
    setBusy(key);
    try {
      notify.success((await request()).message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["website-layout-request", id] }),
        queryClient.invalidateQueries({ queryKey: ["listing", "website-layout-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["directory-summary"] }),
      ]);
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(null);
    }
  }

  if (query.isPending) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (query.isError) return <p className="text-sm text-destructive">{query.error.message}</p>;
  const r = query.data;

  const markDone = async () => {
    const ok = await confirm({
      title: "Mark this request as done?",
      description: "Do this once the custom layout is built and published. The website is marked as a custom layout.",
      confirmLabel: "Mark Done",
    });
    if (ok) void act("done", () => api.post(`admin/directory/site-requests/${id}/done`));
  };
  const decline = async () => {
    const note = await askReason({
      title: "Decline this request?",
      description: r.invoice ? "The unpaid quote invoice is voided. The owner sees your note." : "The owner sees your note.",
      label: "Why (the owner will see this)",
      requiredMessage: "Tell the owner why, in a sentence or two.",
      confirmLabel: "Decline",
      danger: true,
    });
    if (note !== null) void act("decline", () => api.post(`admin/directory/site-requests/${id}/decline`, { note }));
  };

  return (
    <div className="layout-request flex flex-col gap-6">
      {reasonDialog}
      <PageHeader back="/directory/websites/requests" backLabel="Custom Layouts" title={r.business?.name ?? "Custom Layout Request"} description="Custom layout request" />

      <section className="panel-card flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <RequestStatusBadge status={r.status} />
          {r.site ? <SiteStateBadge state={r.site.state} /> : <span className="text-sm text-muted-foreground">No website started yet</span>}
        </div>
        <blockquote className="rounded-md border-l-4 border-marigold-400 bg-muted/50 px-4 py-3 text-sm whitespace-pre-line">{r.message}</blockquote>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Fact label="Asked By">{r.requested_by ? `${r.requested_by.name} (${r.requested_by.email})` : "—"}</Fact>
          <Fact label="Asked">{formatDateTime(r.created_at)}</Fact>
          <Fact label="Plan">{r.business?.plan ?? "No plan"}</Fact>
          <Fact label="Quote">{r.quote ?? "Not sent yet"}</Fact>
          <Fact label="Invoice">
            {r.invoice ? (
              <Link href={`/billing/invoices/${r.invoice.id}`} className="inline-flex items-center gap-1 font-medium hover:underline">
                <Receipt className="size-4" aria-hidden />
                {r.invoice.number ?? "Draft"} · {r.invoice.is_paid ? "Paid" : r.invoice.status === "void" ? "Voided" : "Not paid yet"}
              </Link>
            ) : (
              "—"
            )}
          </Fact>
          <Fact label="Last Step">{r.handled_by ? `${r.handled_by}, ${formatDateTime(r.handled_at)}` : "—"}</Fact>
          <Fact label="Links">
            <span className="flex flex-wrap gap-x-3">
              {r.business ? (
                <Link href={`/directory/businesses/${r.business.id}/details`} className="font-medium hover:underline">
                  Place listing
                </Link>
              ) : null}
              {r.site ? (
                <Link href={`/directory/websites/${r.site.id}`} className="font-medium hover:underline">
                  Website
                </Link>
              ) : null}
            </span>
          </Fact>
        </dl>
        {r.staff_note ? <p className="rounded-md bg-muted px-3 py-2 text-sm">Note to the owner: {r.staff_note}</p> : null}
        <div className="flex flex-wrap gap-2">
          {r.status === "new" || r.status === "paid" ? (
            <Button onClick={markDone} disabled={busy !== null} variant={r.status === "paid" ? "default" : "outline"}>
              <CircleCheck />
              {r.status === "new" ? "Done Without a Quote" : "Mark Done"}
            </Button>
          ) : null}
          {r.status === "new" || r.status === "quoted" ? (
            <Button variant="destructive" onClick={decline} disabled={busy !== null}>
              <CircleX />
              Decline
            </Button>
          ) : null}
        </div>
      </section>

      {r.status === "new" ? <QuoteForm request={r} /> : null}
    </div>
  );
}

/** The quote goes out as an invoice, emailed to the owner; paying it moves the request to "Paid · Build It". */
function QuoteForm({ request }: { request: AdminSiteLayoutRequest }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState(`Custom website layout for ${request.business?.name ?? "your business"}`);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await confirm({
      title: `Send a quote of RM ${Number(amount || 0).toFixed(2)}?`,
      description: "An invoice is issued and emailed to the owner straight away. Issued invoices can be voided but not deleted.",
      confirmLabel: "Send Quote",
    });
    if (!ok) return;
    setSending(true);
    setErrors({});
    try {
      const r = await api.post<MessageResponse>(`admin/directory/site-requests/${request.id}/quote`, { amount: Number(amount), description, note: note.trim() || null });
      notify.success(r.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["website-layout-request", request.id] }),
        queryClient.invalidateQueries({ queryKey: ["listing", "website-layout-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["directory-summary"] }),
      ]);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])));
      } else {
        notify.error(error);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel-card flex flex-col gap-4" aria-labelledby="quote-title">
      <div>
        <h2 id="quote-title" className="panel-card-title">
          Send a Quote
        </h2>
        <p className="panel-card-description">The price for building this layout. Tax is added the same way as on other invoices.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <FormField id="quote-amount" label="Price (RM)" error={errors.amount}>
          <Input id="quote-amount" type="number" inputMode="decimal" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </FormField>
        <FormField id="quote-description" label="Invoice Line" error={errors.description}>
          <Input id="quote-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} required />
        </FormField>
      </div>
      <FormField id="quote-note" label="Note to the Owner (Optional)" hint="What's included and how long it takes." error={errors.note}>
        <Textarea id="quote-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
      </FormField>
      <Button type="submit" disabled={sending || !amount} className="self-start">
        {sending ? <Loader2 className="animate-spin" /> : <Send />}
        Send Quote
      </Button>
    </form>
  );
}
