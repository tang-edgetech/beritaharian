"use client";

import { AuditListing } from "@/components/logs/audit-listing";
import { LoginListing } from "@/components/logs/login-listing";
import { RouteTabs } from "@/components/route-tabs";
import { SettingsFrame } from "@/components/settings/settings-frame";
import { useAuth } from "@/lib/auth";
import { notFound, useParams } from "next/navigation";

const VIEWS = [
  {
    key: "sign-ins",
    label: "Sign-Ins",
    permission: "logs.view",
    description: "Every sign-in, successful or failed. Tick failed ones to mark them noted, fixed or no action needed, with a remark.",
  },
  {
    key: "changes",
    label: "Changes",
    permission: "audit.view",
    description: "Who changed what, with the values before and after. Only changes that went through are recorded.",
  },
] as const;

/** Settings › Logs: sign-ins and changes, each on its own route. Tick rows to export them as CSV or JSON. */
export default function LogViewPage() {
  const { view } = useParams<{ view: string }>();
  const { can } = useAuth();
  const current = VIEWS.find((v) => v.key === view);

  if (!current) notFound();

  return (
    <SettingsFrame allowed={can(current.permission)}>
      <RouteTabs label="Logs" tabs={VIEWS.filter((v) => can(v.permission)).map((v) => ({ href: `/settings/logs/${v.key}`, label: v.label }))} />
      <p className="text-sm text-muted-foreground">{current.description}</p>
      {current.key === "sign-ins" ? <LoginListing /> : <AuditListing />}
    </SettingsFrame>
  );
}
