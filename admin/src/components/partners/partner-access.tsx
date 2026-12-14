"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { FormField } from "@/components/form-field";
import { IconAction } from "@/components/icon-action";
import { SecretDialog, type ShownSecret } from "@/components/partners/secret-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { notify } from "@/lib/notify";
import { WEBHOOK_EVENTS, eventLabel } from "@/lib/partners";
import type { AdminPartner, AdminPartnerKey, AdminPartnerRequest, AdminPartnerWebhook, AdminWebhookDelivery, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, KeyRound, Loader2, Pencil, Plus, Power, PowerOff, RefreshCw, RotateCw, Send, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

const KEY_STATE = {
  active: { label: "Active", tone: "good" },
  revoked: { label: "Revoked", tone: "neutral" },
  expired: { label: "Expired", tone: "warning" },
} as const;

// ---- keys ---------------------------------------------------------------------------------------

/** A partner's keys: make one (shown once), see when each was last used, revoke. */
export function PartnerKeys({ partner }: { partner: AdminPartner }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<ShownSecret | null>(null);
  const keys = useQuery({
    queryKey: ["partner-keys", partner.id],
    queryFn: () => api.get<{ data: AdminPartnerKey[] }>(`admin/partners/${partner.id}/keys`).then((r) => r.data),
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["partner-keys", partner.id] }), queryClient.invalidateQueries({ queryKey: ["partner", partner.id] })]);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      notify.info("Please name the key, e.g. “Production server”.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<{ message: string; data: AdminPartnerKey }>(`admin/partners/${partner.id}/keys`, { name: name.trim(), expires_in_days: days ? Number(days) : null });
      setSecret({ title: "Copy the Key Now", description: `Send it to ${partner.name} privately (not by plain e-mail if you can avoid it). It will not be shown again; if it is lost, make a new one and revoke this.`, value: result.data.key ?? "" });
      setName("");
      setDays("");
      await refresh();
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(key: AdminPartnerKey) {
    const ok = await confirm({ title: `Revoke “${key.name}”?`, description: "Calls with this key are refused from now on. This can't be undone; make a new key if they still need access.", confirmLabel: "Revoke Key", danger: true });
    if (!ok) return;
    try {
      notify.success((await api.post<MessageResponse>(`admin/partners/${partner.id}/keys/${key.id}/revoke`)).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <div className="partner-keys flex flex-col gap-4">
      {!partner.allowed_ips.length ? (
        <p className="panel-card border-marigold-300 bg-marigold-50 text-sm dark:bg-marigold-950">
          No IP addresses are allowed yet, so keys won&apos;t work. Add the partner&apos;s server addresses under Details.
        </p>
      ) : null}
      <form onSubmit={create} className="panel-card flex flex-col gap-4" noValidate>
        <div>
          <h2 className="panel-card-title">Make a Key</h2>
          <p className="panel-card-description">Partners send it as “Authorization: Bearer …”. One key per server or environment makes it easy to revoke just one.</p>
        </div>
        <fieldset className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end" disabled={busy}>
          <FormField id="key-name" label="Name">
            <Input id="key-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Production server" />
          </FormField>
          <FormField id="key-days" label="Expires After (optional)">
            <select id="key-days" value={days} onChange={(e) => setDays(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              <option value="">Never</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
            </select>
          </FormField>
          <Button type="submit" className="self-end">
            {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
            Make Key
          </Button>
        </fieldset>
      </form>

      <section className="panel-card flex flex-col gap-3" aria-label="Keys">
        <h2 className="panel-card-title">Keys</h2>
        {keys.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : keys.isError ? (
          <p className="text-sm">{keys.error.message}</p>
        ) : !keys.data.length ? (
          <p className="text-sm text-muted-foreground">No keys yet.</p>
        ) : (
          <ul className="partner-key-list flex flex-col divide-y">
            {keys.data.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{k.name}</span>
                    <StatusBadge tone={KEY_STATE[k.state].tone}>{KEY_STATE[k.state].label}</StatusBadge>
                  </span>
                  <code className="font-mono text-xs text-muted-foreground">{k.hint}</code>
                  <span className="text-xs text-muted-foreground">
                    Made {formatDate(k.created_at)}
                    {k.created_by ? ` by ${k.created_by}` : ""}
                    {k.expires_at ? ` · expires ${formatDate(k.expires_at)}` : ""}
                    {" · "}
                    {k.last_used_at ? `last used ${formatRelative(k.last_used_at)} from ${k.last_used_ip}` : "never used"}
                  </span>
                </span>
                {k.state === "active" ? <IconAction icon={Ban} label="Revoke Key" danger onClick={() => revoke(k)} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <SecretDialog secret={secret} onClose={() => setSecret(null)} />
    </div>
  );
}

// ---- webhooks -----------------------------------------------------------------------------------

function WebhookEditor({ partner, webhook, onDone, onSecret }: { partner: AdminPartner; webhook?: AdminPartnerWebhook; onDone: () => void; onSecret: (s: ShownSecret) => void }) {
  const queryClient = useQueryClient();
  const allowed = WEBHOOK_EVENTS.filter((e) => partner.scopes.includes(e.scope));
  const [url, setUrl] = useState(webhook?.url ?? "");
  const [events, setEvents] = useState<string[]>(webhook?.events ?? allowed.map((e) => e.value));
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!url.trim().startsWith("http")) {
      notify.info("Add the full https:// address of their webhook.");
      return;
    }
    if (!events.length) {
      notify.info("Choose at least one event.");
      return;
    }
    setBusy(true);
    try {
      if (webhook) {
        notify.success((await api.put<MessageResponse>(`admin/partners/${partner.id}/webhooks/${webhook.id}`, { url: url.trim(), events })).message);
      } else {
        const result = await api.post<{ message: string; data: AdminPartnerWebhook }>(`admin/partners/${partner.id}/webhooks`, { url: url.trim(), events });
        onSecret({ title: "Copy the Signing Secret", description: "The partner uses it to check each call really came from us. It will not be shown again; you can make a new one later.", value: result.data.secret ?? "" });
      }
      await queryClient.invalidateQueries({ queryKey: ["partner-webhooks", partner.id] });
      onDone();
    } catch (error) {
      notify.error(error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="webhook-editor flex flex-col gap-4 rounded-lg border p-4">
      <fieldset className="flex flex-col gap-4" disabled={busy}>
        <FormField id={`hook-url-${webhook?.id ?? "new"}`} label="Their Webhook Address" hint="Must start with https://. We send a signed POST for each event.">
          <Input id={`hook-url-${webhook?.id ?? "new"}`} type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/hooks/cendolsatay" />
        </FormField>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Events</span>
          {allowed.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {allowed.map((e) => (
                <Label key={e.value} htmlFor={`ev-${webhook?.id ?? "new"}-${e.value}`} className="flex cursor-pointer items-center gap-2 font-normal">
                  <Checkbox id={`ev-${webhook?.id ?? "new"}-${e.value}`} checked={events.includes(e.value)} onCheckedChange={(on) => setEvents((all) => (on ? [...all, e.value] : all.filter((x) => x !== e.value)))} />
                  <span className="flex flex-col">
                    <span className="text-sm">{e.label}</span>
                    <code className="text-xs text-muted-foreground">{e.value}</code>
                  </span>
                </Label>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">This partner has no access that sends events. Choose what they may do under Details first.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!allowed.length}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {webhook ? "Save Webhook" : "Add Webhook"}
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

/** Where we tell the partner about new and changed stories and alerts. */
export function PartnerWebhooks({ partner }: { partner: AdminPartner }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [secret, setSecret] = useState<ShownSecret | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const hooks = useQuery({
    queryKey: ["partner-webhooks", partner.id],
    queryFn: () => api.get<{ data: AdminPartnerWebhook[] }>(`admin/partners/${partner.id}/webhooks`).then((r) => r.data),
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["partner-webhooks", partner.id] }), queryClient.invalidateQueries({ queryKey: ["listing"] })]);
  const base = `admin/partners/${partner.id}/webhooks`;

  async function test(h: AdminPartnerWebhook) {
    setTesting(h.id);
    try {
      notify.success((await api.post<MessageResponse>(`${base}/${h.id}/test`)).message);
    } catch (error) {
      notify.error(error);
    } finally {
      setTesting(null);
      await refresh();
    }
  }

  async function toggle(h: AdminPartnerWebhook) {
    try {
      notify.success((await api.put<MessageResponse>(`${base}/${h.id}`, { url: h.url, events: h.events, is_active: !h.is_active })).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function rotate(h: AdminPartnerWebhook) {
    const ok = await confirm({ title: "Make a New Signing Secret?", description: "The old secret stops working straight away, so the partner's checks fail until they switch to the new one.", confirmLabel: "Make New Secret", danger: true });
    if (!ok) return;
    try {
      const result = await api.post<{ message: string; data: AdminPartnerWebhook }>(`${base}/${h.id}/secret`);
      setSecret({ title: "Copy the New Signing Secret", description: "Send it to the partner. It will not be shown again.", value: result.data.secret ?? "" });
    } catch (error) {
      notify.error(error);
    }
  }

  async function remove(h: AdminPartnerWebhook) {
    const ok = await confirm({ title: "Remove this webhook?", description: `We stop sending events to ${h.url}. Past deliveries are removed too.`, confirmLabel: "Remove", danger: true });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`${base}/${h.id}`)).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <div className="partner-webhooks flex flex-col gap-4">
      <section className="panel-card flex flex-col gap-3" aria-label="Webhooks">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="panel-card-title">Webhooks</h2>
            <p className="panel-card-description">We call these addresses when something happens, so the partner doesn&apos;t have to keep asking. Calls are signed and retried for about 6 hours; a webhook is switched off after 20 failures in a row.</p>
          </div>
          {editing !== "new" ? (
            <Button variant="outline" size="sm" onClick={() => setEditing("new")}>
              <Plus />
              Add Webhook
            </Button>
          ) : null}
        </div>
        {editing === "new" ? <WebhookEditor partner={partner} onDone={() => setEditing(null)} onSecret={setSecret} /> : null}
        {hooks.isPending ? (
          <Skeleton className="h-20 w-full" />
        ) : hooks.isError ? (
          <p className="text-sm">{hooks.error.message}</p>
        ) : !hooks.data.length && editing !== "new" ? (
          <p className="text-sm text-muted-foreground">No webhooks. The partner can still ask the API for changes with “updated_since”.</p>
        ) : (
          <ul className="webhook-list flex flex-col divide-y">
            {hooks.data.map((h) =>
              editing === h.id ? (
                <li key={h.id} className="py-3">
                  <WebhookEditor partner={partner} webhook={h} onDone={() => setEditing(null)} onSecret={setSecret} />
                </li>
              ) : (
                <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 font-medium break-all">{h.url}</span>
                      <StatusBadge tone={h.is_active ? "good" : "neutral"}>{h.is_active ? "On" : "Off"}</StatusBadge>
                      {h.failure_count ? <StatusBadge tone="danger">{h.failure_count} failed in a row</StatusBadge> : null}
                    </span>
                    <span className="text-xs text-muted-foreground">{h.events.map(eventLabel).join(" · ")}</span>
                    <span className="text-xs text-muted-foreground">
                      {h.last_success_at ? `Last delivered ${formatRelative(h.last_success_at)}` : "Nothing delivered yet"}
                      {h.last_failure_at ? ` · last failure ${formatRelative(h.last_failure_at)}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-1">
                    <IconAction icon={testing === h.id ? Loader2 : Send} label="Send a Test" onClick={() => test(h)} disabled={testing !== null} />
                    <IconAction icon={h.is_active ? PowerOff : Power} label={h.is_active ? "Switch Off" : "Switch On"} onClick={() => toggle(h)} />
                    <IconAction icon={Pencil} label="Edit" onClick={() => setEditing(h.id)} />
                    <IconAction icon={RefreshCw} label="New Signing Secret" onClick={() => rotate(h)} />
                    <IconAction icon={Trash2} label="Remove" danger onClick={() => remove(h)} />
                  </span>
                </li>
              ),
            )}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-3" aria-label="Deliveries">
        <h2 className="panel-card-title">Deliveries</h2>
        <DeliveryListing partner={partner} />
      </section>
      <SecretDialog secret={secret} onClose={() => setSecret(null)} />
    </div>
  );
}

const DELIVERY_STATE = {
  pending: { label: "Trying", tone: "warning" },
  delivered: { label: "Delivered", tone: "good" },
  failed: { label: "Failed", tone: "danger" },
} as const;

function DeliveryListing({ partner }: { partner: AdminPartner }) {
  const queryClient = useQueryClient();
  const filters = useMemo<ListingFilter[]>(
    () => [
      { key: "status", label: "Status", type: "select", options: Object.entries(DELIVERY_STATE).map(([value, s]) => ({ value, label: s.label })) },
      { key: "event", label: "Event", type: "select", options: [...WEBHOOK_EVENTS.map((e) => ({ value: e.value, label: e.label })), { value: "ping", label: "Test" }] },
    ],
    [],
  );

  async function retry(d: AdminWebhookDelivery) {
    try {
      notify.success((await api.post<MessageResponse>(`admin/partners/${partner.id}/deliveries/${d.id}/retry`)).message);
    } catch (error) {
      notify.error(error);
    }
    await queryClient.invalidateQueries({ queryKey: ["listing"] });
  }

  const columns = useMemo<ListingColumn<AdminWebhookDelivery>[]>(
    () => [
      {
        id: "event",
        header: "Event",
        hideable: false,
        cell: (d) => (
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">{eventLabel(d.event)}</span>
            {d.error ? <span className="truncate text-xs text-destructive" title={d.error}>{d.error}</span> : <code className="text-xs text-muted-foreground">{d.event}</code>}
          </span>
        ),
      },
      { id: "status", header: "Status", cell: (d) => <StatusBadge tone={DELIVERY_STATE[d.status].tone}>{DELIVERY_STATE[d.status].label}</StatusBadge> },
      { id: "answer", header: "Their Answer", cell: (d) => <span className="text-sm tabular-nums">{d.response_status ?? "–"}</span> },
      { id: "attempts", header: "Tries", cell: (d) => <span className="text-sm tabular-nums">{d.attempts}</span> },
      { id: "url", header: "Address", hiddenByDefault: true, cell: (d) => <span className="text-xs break-all">{d.url}</span> },
      { id: "when", header: "When", cell: (d) => <span className="text-sm whitespace-nowrap" title={formatDateTime(d.created_at)}>{formatRelative(d.created_at)}</span> },
    ],
    [],
  );

  return (
    <DataListing<AdminWebhookDelivery>
      name={`partner-deliveries-${partner.id}`}
      endpoint={`admin/partners/${partner.id}/deliveries`}
      columns={columns}
      filters={filters}
      getRowId={(d) => d.id}
      defaultSort="-created_at"
      empty={{ title: "No Deliveries Yet", description: "Each event we send shows here with the partner's answer." }}
      rowActions={(d) => (d.status !== "delivered" && d.event !== "ping" ? <IconAction icon={RotateCw} label="Send Again" onClick={() => retry(d)} /> : null)}
    />
  );
}

// ---- activity -----------------------------------------------------------------------------------

/** Every call the partner made in the last 60 days, including refused ones (wrong IP, revoked key). */
export function PartnerRequests({ partner }: { partner: AdminPartner }) {
  const filters = useMemo<ListingFilter[]>(
    () => [{ key: "result", label: "Result", type: "select", options: [{ value: "ok", label: "Answered" }, { value: "refused", label: "Refused or Failed" }] }],
    [],
  );
  const columns = useMemo<ListingColumn<AdminPartnerRequest>[]>(
    () => [
      {
        id: "call",
        header: "Call",
        hideable: false,
        cell: (r) => (
          <span className="flex min-w-0 flex-col">
            <code className="truncate text-sm">
              {r.method} {r.path}
            </code>
            {r.key ? <span className="text-xs text-muted-foreground">{r.key.name}</span> : null}
          </span>
        ),
      },
      {
        id: "status",
        header: "Answer",
        cell: (r) => (
          <span className="flex flex-wrap items-center gap-1">
            <StatusBadge tone={r.status < 400 ? "good" : r.status < 500 ? "warning" : "danger"}>{r.status}</StatusBadge>
            {r.code ? <code className="text-xs text-muted-foreground">{r.code}</code> : null}
          </span>
        ),
      },
      { id: "ip", header: "From IP", cell: (r) => <span className="text-sm tabular-nums">{r.ip}</span> },
      { id: "time", header: "Took", hiddenByDefault: true, cell: (r) => <span className="text-sm tabular-nums">{r.duration_ms ?? "–"} ms</span> },
      { id: "when", header: "When", cell: (r) => <span className="text-sm whitespace-nowrap" title={formatDateTime(r.created_at)}>{formatRelative(r.created_at)}</span> },
    ],
    [],
  );

  return (
    <DataListing<AdminPartnerRequest>
      name={`partner-requests-${partner.id}`}
      endpoint={`admin/partners/${partner.id}/requests`}
      columns={columns}
      filters={filters}
      getRowId={(r) => String(r.id)}
      defaultSort="-created_at"
      empty={{ title: "No Calls Yet", description: "Calls with this partner's keys show here, including refused ones, for 60 days." }}
    />
  );
}

