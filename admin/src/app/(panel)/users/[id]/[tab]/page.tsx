"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { AuditListing } from "@/components/logs/audit-listing";
import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge, UserStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { UserForm } from "@/components/users/user-form";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatRelative } from "@/lib/format";
import { notify } from "@/lib/notify";
import type { MessageResponse, User } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, ShieldOff } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useState } from "react";

const TABS = ["profile", "access", "security", "activity"] as const;
type Tab = (typeof TABS)[number];

/**
 * Two-step sign-in is mandatory for staff roles. Only an admin can turn it off for one person (which also switches
 * theirs off) and back on. Not shown on your own account: another admin has to change it.
 */
function TwoFactorRequirement({ user }: { user: User }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  // staff roles need it unless exempted; people outside those roles are never asked
  const mandatory = Boolean(user.two_factor_required);
  const canToggle = mandatory || Boolean(user.two_factor_exempt);

  async function change(required: boolean) {
    const ok = await confirm(
      required
        ? {
            title: `Make Two-Step Sign-In Mandatory for ${user.name}?`,
            description: user.two_factor_enabled ? "They already use it, so nothing changes for them today." : "They will set it up before they can use the admin panel again.",
            confirmLabel: "Make Mandatory",
          }
        : {
            title: `Turn Off Two-Step Sign-In for ${user.name}?`,
            description: "Their codes stop working and they sign in with a password only, until an admin turns it back on. Anyone with their password could sign in as them.",
            confirmLabel: "Turn Off",
            danger: true,
          },
    );
    if (!ok) return;
    setBusy(true);
    try {
      const result = await api.put<MessageResponse>(`admin/users/${user.id}/two-factor-requirement`, { required });
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["user", user.id] });
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="two-factor-requirement panel-card flex flex-col gap-3 md:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="panel-card-title">Mandatory Two-Step Sign-In</h2>
          <p className="panel-card-description">
            {canToggle
              ? "On by default for staff. Only admins can turn it off for someone, for example a shared front-desk account."
              : "Their roles don't need it, so it's their choice. Give them a staff role to make it mandatory."}
          </p>
        </div>
        <Switch
          id="two-factor-requirement"
          aria-label="Mandatory Two-Step Sign-In"
          checked={mandatory}
          disabled={busy || !canToggle}
          onCheckedChange={(checked) => void change(checked)}
        />
      </div>
    </section>
  );
}

function SecurityTab({ user }: { user: User }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { can, user: me } = useAuth();
  const isSelf = me?.id === user.id;

  async function run(path: string, options: Parameters<typeof confirm>[0]) {
    if (!(await confirm(options))) return;
    try {
      const result = path.endsWith("two-factor")
        ? await api.delete<MessageResponse>(path)
        : await api.post<MessageResponse>(path);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["user", user.id] });
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <div className="user-security-tab grid gap-4 md:grid-cols-2">
      <section className="panel-card flex flex-col gap-3">
        <h2 className="panel-card-title">Sign-In</h2>
        <dl className="user-security-facts grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Account Confirmed</dt>
          <dd>{user.is_verified ? `Yes, ${formatDateTime(user.email_verified_at ?? user.phone_verified_at)}` : "Not yet"}</dd>
          <dt className="text-muted-foreground">Two-Step Sign-In</dt>
          <dd className="flex flex-wrap gap-2">
            {user.two_factor_enabled ? <StatusBadge tone="good">On</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>}
            {user.two_factor_required ? <StatusBadge tone="neutral">Mandatory</StatusBadge> : null}
            {user.two_factor_exempt ? <StatusBadge tone="warning">Turned Off by an Admin</StatusBadge> : null}
          </dd>
          <dt className="text-muted-foreground">Password</dt>
          <dd>{user.password_change_required ? <StatusBadge tone="warning">Must Choose a New One at Next Sign-In</StatusBadge> : "Chosen by them"}</dd>
          <dt className="text-muted-foreground">Last Sign-In</dt>
          <dd>{formatRelative(user.last_login_at)}</dd>
        </dl>
      </section>
      {can("users.update") ? (
        <section className="panel-card flex flex-col gap-3">
          <h2 className="panel-card-title">Help With Access</h2>
          <p className="panel-card-description">Use these when someone loses their phone or thinks their account was used by someone else.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                run(`admin/users/${user.id}/sign-out-everywhere`, {
                  title: `Sign ${user.name} Out Everywhere?`,
                  description: "They will need to sign in again on every device.",
                  confirmLabel: "Sign Out Everywhere",
                })
              }
            >
              <LogOut />
              Sign Out Everywhere
            </Button>
            <Button
              variant="destructive"
              disabled={!user.two_factor_enabled}
              onClick={() =>
                run(`admin/users/${user.id}/two-factor`, {
                  title: `Reset Two-Step Sign-In for ${user.name}?`,
                  description: "Only do this after you have checked it's really them. They will set it up again next time they sign in.",
                  confirmLabel: "Reset",
                  danger: true,
                })
              }
            >
              <ShieldOff />
              Reset Two-Step Sign-In
            </Button>
          </div>
        </section>
      ) : null}
      {can("users.update") && !isSelf ? <TwoFactorRequirement user={user} /> : null}
    </div>
  );
}

export default function UserDetailPage() {
  const { id, tab } = useParams<{ id: string; tab: string }>();
  const { can } = useAuth();

  const query = useQuery({
    queryKey: ["user", id],
    queryFn: () => api.get<{ data: User }>(`admin/users/${id}`).then((r) => r.data),
  });

  if (!TABS.includes(tab as Tab)) notFound();

  const user = query.data;
  const tabs = [
    { href: `/users/${id}/profile`, label: "Profile" },
    { href: `/users/${id}/access`, label: "Roles & Access" },
    { href: `/users/${id}/security`, label: "Security" },
    ...(can("audit.view") ? [{ href: `/users/${id}/activity`, label: "Activity" }] : []),
  ];

  return (
    <>
      <PageHeader
        back="/users"
        backLabel="Users"
        title={user ? user.name : <Skeleton className="h-8 w-56" />}
        description={
          user ? (
            <span className="flex flex-wrap items-center gap-2">
              <UserStatusBadge status={user.status} deleted={Boolean(user.deleted_at)} />
              <span>{user.email}</span>
              <span aria-hidden>·</span>
              <span>Joined {formatDateTime(user.created_at)}</span>
            </span>
          ) : null
        }
      />
      <RouteTabs tabs={tabs} label="User sections" />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <div className="panel-card text-center">
          <p className="font-medium">{query.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
            Try Again
          </Button>
        </div>
      ) : user ? (
        <>
          {tab === "profile" ? <UserForm key={`profile-${user.id}`} section="profile" user={user} /> : null}
          {tab === "access" ? <UserForm key={`access-${user.id}`} section="access" user={user} /> : null}
          {tab === "security" ? <SecurityTab user={user} /> : null}
          {tab === "activity" ? <AuditListing name={`user-activity-${user.id}`} extraQuery={{ "filter[subject_user]": user.id }} /> : null}
        </>
      ) : null}
    </>
  );
}
