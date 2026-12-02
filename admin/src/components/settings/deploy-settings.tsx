"use client";

import { SettingsForm, type SettingSection } from "@/components/settings/settings-form";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import { useState } from "react";

const SECTIONS: SettingSection[] = [
  {
    title: "Automatic deploys",
    description: "The server's deploy script checks GitHub on a timer. When there is a new push to the branch below, it pulls it, updates the site and sends an alert.",
    fields: [
      { key: "auto_deploy", label: "Deploy new pushes automatically", type: "switch", hint: "Off: the script only reports that a new push is waiting." },
      { key: "branch", label: "Branch to deploy", type: "text", placeholder: "main" },
      { key: "check_minutes", label: "Check GitHub every (minutes)", type: "number", hint: "5 suits most sites." },
      { key: "run_migrations", label: "Update the database after pulling", type: "switch", hint: "Runs the new database changes that come with a push." },
      { key: "rebuild_sites", label: "Rebuild the public site and admin after pulling", type: "switch" },
    ],
  },
  {
    title: "Who gets alerts",
    description: "Bot tokens and API keys stay in the server's .env file. Here you only choose where the messages go.",
    fields: [
      {
        key: "notify_channels",
        label: "Send alerts by",
        type: "checklist",
        options: [
          { value: "telegram", label: "Telegram" },
          { value: "whatsapp", label: "WhatsApp" },
        ],
      },
      {
        key: "telegram_chat_ids",
        label: "Telegram chat IDs",
        type: "lines",
        placeholder: "-1001234567890",
        hint: "One per line. A group ID starts with -100. Add the bot to the group first, or use @channelname for a channel.",
      },
      {
        key: "whatsapp_numbers",
        label: "WhatsApp numbers",
        type: "lines",
        placeholder: "60123456789",
        hint: "One per line, with the country code. WhatsApp only delivers to a number that messaged the business number in the last 24 hours, unless approved templates are used.",
      },
    ],
  },
  {
    title: "What to send",
    fields: [
      {
        key: "notify_events",
        label: "Alerts",
        type: "checklist",
        options: [
          { value: "deploy_done", label: "A new deploy finished (with the commit message)" },
          { value: "deploy_failed", label: "A deploy failed" },
          { value: "deploy_waiting", label: "A new push is waiting (when automatic deploys are off)" },
          { value: "site_down", label: "The site, admin or API stopped answering" },
          { value: "site_up", label: "It is back up" },
          { value: "server_warning", label: "Server running low on disk or memory" },
          { value: "ssl_expiry", label: "Security certificate (HTTPS) about to expire" },
          { value: "domain_expiry", label: "Domain name about to expire" },
          { value: "daily_summary", label: "Daily summary" },
        ],
      },
      { key: "daily_summary_time", label: "Daily summary at", type: "text", placeholder: "08:00", hint: "24-hour time, Malaysia time. Leave empty for no summary." },
      {
        key: "expiry_reminder_days",
        label: "Remind before expiry (days)",
        type: "lines",
        placeholder: "30",
        hint: "One number per line, e.g. 30, 7 and 1. Used for certificates, the domain and, later, plan renewals.",
      },
    ],
  },
  {
    title: "Watching the server",
    fields: [
      { key: "watch_minutes", label: "Check every (minutes)", type: "number" },
      {
        key: "watch_urls",
        label: "Extra addresses to check",
        type: "lines",
        placeholder: "https://cendolsatay.my/api/v1/health",
        hint: "The public site, admin and API are always checked. Add others here, one per line.",
      },
      { key: "disk_warn_percent", label: "Warn when the disk is this full (%)", type: "number" },
      { key: "memory_warn_percent", label: "Warn when memory is this full (%)", type: "number" },
    ],
  },
];

interface AlertChannel {
  key: string;
  label: string;
  configured: boolean;
  env: string[];
}

/** Whether the bot keys are in .env, and a button to send a test message with the saved settings. */
function AlertChannels() {
  const [sending, setSending] = useState(false);
  const channels = useQuery({
    queryKey: ["alert-channels"],
    queryFn: () => api.get<{ data: AlertChannel[] }>("admin/alert-channels").then((r) => r.data),
  });

  async function sendTest() {
    setSending(true);
    try {
      const result = await api.post<{ message: string }>("admin/alert-channels/test");
      notify.success(result.message);
    } catch (error) {
      notify.error(error);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="alert-channels panel-card flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="panel-card-title">Alert channels</h2>
          <p className="panel-card-description">Save the settings above first, then send a test to check every chat and number gets it.</p>
        </div>
        <Button variant="outline" onClick={sendTest} disabled={sending}>
          {sending ? <Loader2 className="animate-spin" /> : <Send />}
          Send a test message
        </Button>
      </div>
      {channels.isPending ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : channels.isError ? (
        <p className="text-sm text-destructive">{channels.error.message}</p>
      ) : (
        <ul className="alert-channel-list grid gap-3 md:grid-cols-2">
          {channels.data.map((c) => (
            <li key={c.key} className="alert-channel flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{c.label}</span>
                {c.configured ? <StatusBadge tone="good">Keys set</StatusBadge> : <StatusBadge tone="neutral">Keys not set</StatusBadge>}
              </div>
              {!c.configured ? (
                <p className="text-sm">
                  Add these to the .env file: <code className="rounded bg-muted px-1 py-0.5 text-xs break-all">{c.env.join(", ")}</code>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Settings › Deploy: what the server's deploy and watchdog scripts do, and who they alert. */
export function DeploySettings() {
  return (
    <div className="deploy-settings flex flex-col gap-6">
      <p className="deploy-scripts-notice rounded-lg border border-marigold-300 bg-marigold-50 p-4 text-sm dark:border-marigold-800 dark:bg-marigold-900/30">
        <strong>Scripts coming next.</strong> The server&apos;s <code>deploy.sh</code> and <code>watchdog.sh</code> will read these settings. Until they are installed, only the
        test message is sent.
      </p>
      <SettingsForm group="deploy" sections={SECTIONS} />
      <AlertChannels />
    </div>
  );
}
