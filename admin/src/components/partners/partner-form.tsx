"use client";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useNewsCategories } from "@/lib/news";
import { notify } from "@/lib/notify";
import { PARTNER_SCOPES } from "@/lib/partners";
import { ApiError, type AdminPartner, type PartnerInput, type PartnerScope } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const blank = (v: string) => (v.trim() ? v.trim() : null);

/** Add or edit a partner: who they are, what they may do, the IP addresses they call from, and their feed. */
export function PartnerForm({ partner }: { partner?: AdminPartner }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const categories = useNewsCategories();
  const [name, setName] = useState(partner?.name ?? "");
  const [website, setWebsite] = useState(partner?.website ?? "");
  const [contactName, setContactName] = useState(partner?.contact_name ?? "");
  const [contactEmail, setContactEmail] = useState(partner?.contact_email ?? "");
  const [ips, setIps] = useState((partner?.allowed_ips ?? []).join("\n"));
  const [scopes, setScopes] = useState<PartnerScope[]>(partner?.scopes ?? ["news:read"]);
  const [credit, setCredit] = useState(partner?.credit ?? "");
  const [category, setCategory] = useState(partner?.default_category ?? "");
  const [feedUrl, setFeedUrl] = useState(partner?.feed_url ?? "");
  const [feedOn, setFeedOn] = useState(partner?.feed_enabled ?? false);
  const [notes, setNotes] = useState(partner?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const writes = scopes.includes("news:write");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!name.trim()) local.name = "Please give the partner a name.";
    if (feedOn && !feedUrl.trim()) local.feed_url = "Add the feed address, or switch the hourly check off.";
    setErrors(local);
    if (Object.keys(local).length) return;

    const body: PartnerInput = {
      name: name.trim(),
      website: blank(website),
      contact_name: blank(contactName),
      contact_email: blank(contactEmail),
      allowed_ips: ips.split(/[\s,]+/).map((ip) => ip.trim()).filter(Boolean),
      scopes,
      credit: blank(credit),
      default_category: category || null,
      feed_url: writes ? blank(feedUrl) : null,
      feed_enabled: writes && feedOn,
      notes: blank(notes),
    };
    setBusy(true);
    try {
      const result = partner
        ? await api.put<{ message: string; data: AdminPartner }>(`admin/partners/${partner.id}`, body)
        : await api.post<{ message: string; data: AdminPartner }>("admin/partners", body);
      notify.success(result.message);
      queryClient.setQueryData(["partner", result.data.id], result.data);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      await queryClient.invalidateQueries({ queryKey: ["partner-summary"] });
      if (partner) setBusy(false);
      else router.push(`/partners/${result.data.id}/keys`);
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k.replace(/\.\d+$/, ""), m[0]])));
      notify.error(error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="partner-form grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4">
        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Partner</legend>
          <h2 className="panel-card-title">Partner</h2>
          <FormField id="partner-name" label="Name" error={errors.name}>
            <Input id="partner-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Melaka Daily" />
          </FormField>
          <FormField id="partner-website" label="Website (optional)" error={errors.website}>
            <Input id="partner-website" type="url" inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://example.com" />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="partner-contact" label="Contact Person (optional)" error={errors.contact_name}>
              <Input id="partner-contact" value={contactName} maxLength={120} onChange={(e) => setContactName(e.target.value)} />
            </FormField>
            <FormField id="partner-email" label="Contact E-Mail (optional)" hint="For problems with their keys or webhooks." error={errors.contact_email}>
              <Input id="partner-email" type="email" inputMode="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
            </FormField>
          </div>
        </fieldset>

        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Access</legend>
          <div>
            <h2 className="panel-card-title">What They May Do</h2>
            <p className="panel-card-description">Choose only what the agreement covers. You can change this any time; it applies straight away.</p>
          </div>
          <div className="partner-scopes grid gap-2 sm:grid-cols-2">
            {PARTNER_SCOPES.map((s) => (
              <Label key={s.value} htmlFor={`scope-${s.value}`} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal ${scopes.includes(s.value) ? "border-primary bg-primary/5" : ""}`}>
                <Checkbox
                  id={`scope-${s.value}`}
                  checked={scopes.includes(s.value)}
                  onCheckedChange={(on) => setScopes((all) => (on ? [...all, s.value] : all.filter((x) => x !== s.value)))}
                  className="mt-0.5"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{s.label}</span>
                  <span className="text-xs text-muted-foreground">{s.hint}</span>
                </span>
              </Label>
            ))}
          </div>
          <FormField
            id="partner-ips"
            label="Allowed IP Addresses"
            hint="One per line: the addresses of the servers that will call us, e.g. 203.0.113.7, or a range such as 203.0.113.0/24. With none, nobody can use their keys."
            error={errors.allowed_ips}
          >
            <Textarea id="partner-ips" rows={4} value={ips} onChange={(e) => setIps(e.target.value)} className="font-mono text-sm" placeholder={"203.0.113.7\n198.51.100.0/24"} />
          </FormField>
        </fieldset>

        {writes ? (
          <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
            <legend className="sr-only">Their stories</legend>
            <div>
              <h2 className="panel-card-title">Stories They Send</h2>
              <p className="panel-card-description">Every story goes to the review queue as “in review”, credited to them with a link to the original. Nothing is published without an editor.</p>
            </div>
            <FormField id="partner-credit" label="Credit Line (optional)" hint="Shown on their stories, e.g. “Melaka Daily”. Blank uses the partner name." error={errors.credit}>
              <Input id="partner-credit" value={credit} maxLength={190} onChange={(e) => setCredit(e.target.value)} placeholder={name || "Melaka Daily"} />
            </FormField>
            <FormField id="partner-category" label="Section When They Don't Say" error={errors.default_category}>
              <select id="partner-category" value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="">Leave for the editor</option>
                {(categories.data ?? []).map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="partner-feed" label="Their Feed (optional)" hint="RSS, Atom or JSON Feed address. We read it every hour and add new stories to the review queue." error={errors.feed_url}>
              <Input id="partner-feed" type="url" inputMode="url" value={feedUrl} onChange={(e) => setFeedUrl(e.target.value)} placeholder="https://example.com/rss" />
            </FormField>
            <div className="flex items-start justify-between gap-4">
              <Label htmlFor="partner-feed-on" className="flex flex-col items-start gap-0.5 font-normal">
                <span className="font-medium">Read the Feed Every Hour</span>
                <span className="text-xs text-muted-foreground">Off: they send stories through the API only.</span>
              </Label>
              <Switch id="partner-feed-on" checked={feedOn} onCheckedChange={setFeedOn} />
            </div>
          </fieldset>
        ) : null}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Notes</legend>
          <FormField id="partner-notes" label="Notes for Staff (optional)" hint="The agreement, who to call, renewal dates. Partners never see this." error={errors.notes}>
            <Textarea id="partner-notes" rows={6} value={notes} maxLength={3000} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
        </fieldset>
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? <Loader2 className="animate-spin" /> : <Save />}
          {partner ? "Save Partner" : "Add Partner"}
        </Button>
      </aside>
    </form>
  );
}
