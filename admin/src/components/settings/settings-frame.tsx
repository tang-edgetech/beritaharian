"use client";

import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { useAuth } from "@/lib/auth";
import type { ReactNode } from "react";

export interface SettingsTab {
  key: string;
  label: string;
  /** any one of these is enough */
  permission: string | string[];
}

/** Every Settings section; each is its own route under /settings. */
export const SETTINGS_TABS: SettingsTab[] = [
  { key: "general", label: "General", permission: "settings.manage" },
  { key: "security", label: "Security", permission: "settings.manage" },
  { key: "company", label: "Company", permission: "settings.manage" },
  { key: "billing", label: "Billing", permission: "settings.manage" },
  { key: "directory", label: "Businesses", permission: "settings.manage" },
  { key: "reports", label: "Reports & Alerts", permission: "settings.manage" },
  { key: "payments", label: "Payments", permission: "settings.manage" },
  { key: "deploy", label: "Deploy", permission: "settings.manage" },
  { key: "logs", label: "Logs", permission: ["logs.view", "audit.view"] },
  { key: "extra", label: "Extra", permission: "settings.manage" },
];

export function useCanAny() {
  const { can } = useAuth();
  return (permission: string | string[]) => (Array.isArray(permission) ? permission.some(can) : can(permission));
}

/** The Settings heading and section tabs, around one section. */
export function SettingsFrame({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  const canAny = useCanAny();

  return (
    <>
      <PageHeader title="Settings" description="Changes here are saved for everyone and recorded in the change log." />
      <RouteTabs label="Settings sections" tabs={SETTINGS_TABS.filter((t) => canAny(t.permission)).map((t) => ({ href: `/settings/${t.key}`, label: t.label }))} />
      {allowed ? children : <p className="panel-card">You don&apos;t have permission to see this section.</p>}
    </>
  );
}
