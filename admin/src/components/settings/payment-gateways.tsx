"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { FormField } from "@/components/form-field";
import { StatusBadge } from "@/components/status-badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { ApiError } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

interface GatewayField {
  key: string;
  label: string;
  secret: boolean;
  set: boolean;
  source: "admin" | "env" | null;
  value: string | null;
  hint: string | null;
}

interface Gateway {
  key: string;
  label: string;
  methods: string[];
  configured: boolean;
  sandbox: boolean;
  fields: GatewayField[];
  env: string[];
  callback_url: string | null;
}

interface SaveInput {
  values: Record<string, string>;
  clear: string[];
  sandbox?: boolean;
}

const QUERY_KEY = ["payment-gateways"];

const METHOD_LABELS: Record<string, string> = {
  fpx: "FPX Online Banking",
  card: "Cards",
  duitnow_qr: "DuitNow QR",
  ewallet: "E-Wallets",
  paypal: "PayPal",
};

const WHERE_TO_FIND: Record<string, string> = {
  billplz: "Billplz › Settings › Account Settings (API Secret Key, X Signature Key) and Billing › Collections (Collection ID). Sandbox keys come from billplz-sandbox.com.",
  paypal: "developer.paypal.com › Apps & Credentials. Use the Sandbox tab for test keys and the Live tab for real ones.",
};

/** Settings › Payments: each gateway's keys. Secret keys are write-only; saving asks for your password again. */
export function PaymentGateways() {
  const gateways = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => api.get<{ data: Gateway[] }>("admin/payment-gateways").then((r) => r.data),
  });

  return (
    <section className="payment-gateways panel-card flex flex-col gap-4">
      <div>
        <h2 className="panel-card-title">Payment Gateways</h2>
        <p className="panel-card-description">
          Keys are stored encrypted and secret keys are never shown again after saving. A key left empty here uses the server&apos;s .env file instead. Each gateway
          starts in sandbox mode, which takes test money only. Switch it to live with the live account&apos;s keys once your business account is approved.
        </p>
      </div>
      {gateways.isPending ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : gateways.isError ? (
        <p className="text-sm text-destructive">{gateways.error.message}</p>
      ) : (
        <ul className="payment-gateway-list grid gap-4 lg:grid-cols-2">
          {gateways.data.map((g) => (
            <li key={g.key}>
              <GatewayCard gateway={g} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GatewayCard({ gateway: g }: { gateway: Gateway }) {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [values, setValues] = useState<Record<string, string>>({});
  const [sandbox, setSandbox] = useState(g.sandbox);
  const [pending, setPending] = useState<SaveInput | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState(false);

  const typed = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ""));
  const dirty = Object.keys(typed).length > 0 || sandbox !== g.sandbox;

  async function startSave(event: FormEvent) {
    event.preventDefault();
    if (!dirty) return;
    if (!sandbox && g.sandbox) {
      const ok = await confirm({
        title: `Switch ${g.label} to Live?`,
        description: "Readers will pay real money from now on. Make sure the keys are from your live account, not the sandbox.",
        confirmLabel: "Go Live",
        danger: true,
      });
      if (!ok) return;
    }
    setPending({ values: typed, clear: [], sandbox: sandbox !== g.sandbox ? sandbox : undefined });
  }

  async function startRemove(field: GatewayField) {
    const ok = await confirm({
      title: `Remove the Saved ${field.label}?`,
      description: g.env.length
        ? `${g.label} goes back to the key in the server's .env file, if there is one. Without it, ${g.label} payments stop until a new key is added.`
        : undefined,
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) setPending({ values: {}, clear: [field.key] });
  }

  function saved(next: Gateway) {
    client.setQueryData<Gateway[]>(QUERY_KEY, (list) => list?.map((item) => (item.key === next.key ? next : item)));
    setValues({});
    setSandbox(next.sandbox);
    setErrors({});
  }

  async function test() {
    setTesting(true);
    try {
      const r = await api.post<{ message: string }>(`admin/payment-gateways/${g.key}/test`);
      notify.success(r.message);
    } catch (error) {
      notify.error(error);
    } finally {
      setTesting(false);
    }
  }

  return (
    <form onSubmit={startSave} className="payment-gateway flex h-full flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{g.label}</span>
        {!g.configured ? (
          <StatusBadge tone="neutral">Keys Not Set</StatusBadge>
        ) : g.sandbox ? (
          <StatusBadge tone="warning">Sandbox · Test Money</StatusBadge>
        ) : (
          <StatusBadge tone="good">Live · Real Money</StatusBadge>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{g.methods.map((m) => METHOD_LABELS[m] ?? m).join(" · ")}</p>

      <div className="flex items-center justify-between gap-3 rounded-md bg-muted/50 p-3">
        <label htmlFor={`${g.key}-sandbox`} className="flex flex-col gap-0.5 text-sm">
          <span className="font-medium">Sandbox Mode</span>
          <span className="text-muted-foreground">{sandbox ? "Test money only." : "Off: real money."}</span>
        </label>
        <Switch id={`${g.key}-sandbox`} checked={sandbox} onCheckedChange={setSandbox} />
      </div>

      <div className="flex flex-col gap-3">
        {g.fields.map((field) => {
          const id = `${g.key}-${field.key}`;
          const status = field.source === "admin" ? "Saved here" : field.source === "env" ? "From the .env file" : "Not set";
          return (
            <FormField
              key={field.key}
              id={id}
              label={
                <span className="flex flex-wrap items-center gap-2">
                  {field.label}
                  <StatusBadge tone={field.set ? "good" : "neutral"}>{status}</StatusBadge>
                </span>
              }
              error={errors[field.key]}
              hint={field.secret && field.hint ? `Current key ends in ${field.hint.slice(-4)}. Type a new one to replace it.` : undefined}
            >
              <div className="flex gap-2">
                {field.secret ? (
                  <PasswordInput
                    id={id}
                    autoComplete="off"
                    value={values[field.key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                    placeholder={field.set ? "Saved, hidden" : "Paste the key"}
                    className="min-w-0 flex-1"
                  />
                ) : (
                  <Input
                    id={id}
                    autoComplete="off"
                    value={values[field.key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                    placeholder={field.value ?? "Paste the ID"}
                    className="min-w-0 flex-1"
                  />
                )}
                {field.source === "admin" ? (
                  <Button type="button" variant="outline" onClick={() => startRemove(field)}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </FormField>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">Where to find them: {WHERE_TO_FIND[g.key]}</p>
      {g.callback_url ? (
        <p className="text-xs text-muted-foreground">
          Callback address (Billplz gets it with each bill automatically): <code className="rounded bg-muted px-1 py-0.5 break-all">{g.callback_url}</code>
        </p>
      ) : null}

      <div className="mt-auto flex flex-wrap gap-2">
        <Button type="submit" disabled={!dirty}>
          Save {g.label} Keys
        </Button>
        <Button type="button" variant="outline" onClick={test} disabled={testing || !g.configured || dirty}>
          {testing ? "Testing…" : "Test Keys"}
        </Button>
      </div>
      {dirty ? <p className="text-xs text-muted-foreground">Save first, then test.</p> : null}

      <PasswordDialog
        gateway={g}
        input={pending}
        onClose={() => setPending(null)}
        onSaved={saved}
        onFieldErrors={(next) => {
          setErrors(next);
          setPending(null);
        }}
      />
    </form>
  );
}

/** Asks for the admin's password before any key is saved or removed. */
function PasswordDialog({
  gateway,
  input,
  onClose,
  onSaved,
  onFieldErrors,
}: {
  gateway: Gateway;
  input: SaveInput | null;
  onClose: () => void;
  onSaved: (gateway: Gateway) => void;
  onFieldErrors: (errors: Record<string, string>) => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = `${gateway.key}-confirm-password`;

  function close() {
    setPassword("");
    setError(null);
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!input) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.put<{ message: string; data: Gateway }>(`admin/payment-gateways/${gateway.key}`, { ...input, password });
      notify.success(r.message);
      onSaved(r.data);
      close();
    } catch (err) {
      if (err instanceof ApiError && err.fieldError("password")) {
        setError(err.fieldError("password") ?? null);
      } else if (err instanceof ApiError && Object.keys(err.errors).some((k) => k.startsWith("values."))) {
        const next: Record<string, string> = {};
        for (const [k, messages] of Object.entries(err.errors)) if (k.startsWith("values.")) next[k.slice(7)] = messages[0];
        setPassword("");
        onFieldErrors(next);
      } else {
        notify.error(err);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={input !== null} onOpenChange={(open) => (!open ? close() : undefined)}>
      <AlertDialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm It&apos;s You</AlertDialogTitle>
            <AlertDialogDescription>Payment keys control where readers&apos; money goes. Type your password to save the {gateway.label} change.</AlertDialogDescription>
          </AlertDialogHeader>
          <FormField id={id} label="Your Password" error={error ?? undefined}>
            <PasswordInput id={id} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </FormField>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={busy}>
              Cancel
            </AlertDialogCancel>
            <Button type="submit" disabled={busy || password === ""}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
