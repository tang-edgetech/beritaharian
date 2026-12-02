"use client";

import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

interface Gateway {
  key: string;
  label: string;
  methods: string[];
  configured: boolean;
  sandbox: boolean;
  env: string[];
  callback_url: string | null;
}

const METHOD_LABELS: Record<string, string> = {
  fpx: "FPX online banking",
  card: "Cards",
  duitnow_qr: "DuitNow QR",
  ewallet: "E-wallets",
  paypal: "PayPal",
};

/** Settings › Payments: whether each gateway has its keys, and whether it takes test or real money. Keys themselves stay in .env. */
export function PaymentGateways() {
  const gateways = useQuery({
    queryKey: ["payment-gateways"],
    queryFn: () => api.get<{ data: Gateway[] }>("admin/payment-gateways").then((r) => r.data),
  });

  return (
    <section className="payment-gateways panel-card flex flex-col gap-4">
      <div>
        <h2 className="panel-card-title">Payment gateways</h2>
        <p className="panel-card-description">
          Keys are set in the server&apos;s .env file, never here. Each gateway starts in sandbox mode, which takes test money only. Switch it to live with the
          live account&apos;s keys once your business account is approved.
        </p>
      </div>
      {gateways.isPending ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : gateways.isError ? (
        <p className="text-sm text-destructive">{gateways.error.message}</p>
      ) : (
        <ul className="payment-gateway-list grid gap-3 md:grid-cols-2">
          {gateways.data.map((g) => (
            <li key={g.key} className="payment-gateway flex flex-col gap-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{g.label}</span>
                {!g.configured ? (
                  <StatusBadge tone="neutral">Keys not set</StatusBadge>
                ) : g.sandbox ? (
                  <StatusBadge tone="warning">Sandbox · test money</StatusBadge>
                ) : (
                  <StatusBadge tone="good">Live · real money</StatusBadge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{g.methods.map((m) => METHOD_LABELS[m] ?? m).join(" · ")}</p>
              {!g.configured ? (
                <p className="text-sm">
                  Add these to the .env file: <code className="rounded bg-muted px-1 py-0.5 text-xs break-all">{g.env.join(", ")}</code>
                </p>
              ) : null}
              {g.callback_url ? (
                <p className="text-sm">
                  Callback address (Billplz fills it in for each bill automatically): <code className="rounded bg-muted px-1 py-0.5 text-xs break-all">{g.callback_url}</code>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
