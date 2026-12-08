"use client";

import { errorMessage, Field, fieldErrors, FormMessage, SubmitButton } from "@/components/account/auth-ui";
import { CheckField, SelectField, TextAreaField } from "@/components/places/form-bits";
import { readerApi } from "@/lib/auth";
import type { BusinessFull, ContactKey, DetailValue, HoursRow, ProfileButton, SectorField } from "@cendol/api-client";
import { optionLabel } from "@cendol/api-client";
import { Lock } from "lucide-react";
import { useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useState, type FormEvent } from "react";
import { HoursEditor } from "./hours-editor";

const CONTACTS: { key: ContactKey; label: string; hint?: string; type?: string }[] = [
  { key: "whatsapp", label: msg("WhatsApp number"), hint: msg("Shown as the first button on your page."), type: "tel" },
  { key: "phone", label: msg("Phone"), type: "tel" },
  { key: "email", label: msg("Email"), type: "email" },
  { key: "website", label: msg("Website") },
  { key: "facebook", label: msg("Facebook page") },
  { key: "instagram", label: "Instagram" },
  { key: "tiktok", label: "TikTok" },
];

const PROFILE_BUTTONS: { key: ProfileButton; label: string; hint: string }[] = [
  { key: "official", label: msg("Official Website"), hint: msg("Opens your own domain in a new tab. Good when your website is where you sell or take bookings.") },
  { key: "landing", label: msg("Landing page here"), hint: msg("Opens the landing page you built on Cendol Satay.") },
];

interface BranchState {
  id: string;
  label: string | null;
  address: string;
  phone: string;
  hours_note: string;
  hours: HoursRow[];
}

/** What an owner can change: description, details, contacts and each branch's phone and hours. */
export function ListingForm({ place, onSaved }: { place: BusinessFull; onSaved: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const fields: SectorField[] = place.sector_fields ?? [];
  const [description, setDescription] = useState(place.description ?? "");
  const [details, setDetails] = useState<Record<string, DetailValue>>({ ...place.details });
  const [contacts, setContacts] = useState<Partial<Record<ContactKey, string>>>({ ...place.contacts });
  const [branches, setBranches] = useState<BranchState[]>(
    place.locations.map((l) => ({ id: l.id, label: l.label, address: l.address, phone: l.phone ?? "", hours_note: l.hours_note ?? "", hours: l.hours ?? [] })),
  );
  const [profileButton, setProfileButton] = useState<ProfileButton>(place.profile_button ?? "official");
  // an unchanged link keeps its status; a new one waits for our team
  const websiteChanged = (contacts.website ?? "").trim() !== (place.contacts.website ?? "");
  const websiteHint = !contacts.website?.trim()
    ? t("Your own domain, e.g. www.yourshop.com. It shows as an Official Website button on your page.")
    : websiteChanged || place.website_status === "waiting"
      ? t("Our team checks new links before they show on your page, usually within a working day.")
      : t("Checked. It shows as the Official Website button on your page.");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const setBranch = (i: number, change: Partial<BranchState>) => setBranches((all) => all.map((b, j) => (j === i ? { ...b, ...change } : b)));

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const r = await readerApi.put<{ message: string }>(`me/businesses/${place.id}`, {
        description,
        details: Object.fromEntries(Object.entries(details).filter(([, v]) => v !== "" && v !== null && !(Array.isArray(v) && !v.length))),
        contacts: Object.fromEntries(Object.entries(contacts).filter(([, v]) => v && v.trim())),
        locations: branches.map((b) => ({ id: b.id, phone: b.phone || null, hours_note: b.hours_note || null, hours: b.hours })),
        profile_button: profileButton,
      });
      setMessage({ tone: "success", text: r.message });
      onSaved();
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="listing-form flex flex-col gap-8" onSubmit={save} noValidate>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <section className="listing-fixed flex flex-col gap-2 rounded-xl bg-santan-100 p-4 text-sm dark:bg-santan-800" aria-labelledby="fixed-title">
        <h2 id="fixed-title" className="inline-flex items-center gap-1.5 font-bold">
          <Lock className="size-4" aria-hidden />
          {tc(t("Name, kind of place and address"))}
        </h2>
        <p>
          <span className="font-semibold">{place.name}</span> · {place.sector?.name}
        </p>
        <p className="text-santan-600 dark:text-santan-300">{t("To change these, ask us using the contact details at the bottom of the page. We check them so listings can't be taken over.")}</p>
      </section>

      <TextAreaField id="listing-description" label={tc(t("About your place"))} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={3000} rows={5} error={errors.description} hint={t("What you're known for, what to order, anything visitors should know.")} />

      {fields.length ? (
        <fieldset className="listing-details flex flex-col gap-4">
          <legend className="mb-2 font-display text-lg font-black">{tc(t("Details"))}</legend>
          {fields.map((field) => {
            const id = `detail-${field.key}`;
            const value = details[field.key];
            const error = errors[`details.${field.key}`];
            if (field.type === "boolean") {
              return <CheckField key={field.key} id={id} label={field.label} checked={value === true} onChange={(v) => setDetails((d) => ({ ...d, [field.key]: v }))} error={error} />;
            }
            if (field.type === "select") {
              return (
                <SelectField key={field.key} id={id} label={field.label} value={typeof value === "string" ? value : ""} onChange={(e) => setDetails((d) => ({ ...d, [field.key]: e.target.value }))} error={error}>
                  <option value="">{tc(t("Not set"))}</option>
                  {(field.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {optionLabel(field, o)}
                    </option>
                  ))}
                </SelectField>
              );
            }
            if (field.type === "multiselect") {
              const chosen = Array.isArray(value) ? value : [];
              return (
                <fieldset key={field.key} className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-semibold">{field.label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {(field.options ?? []).map((o) => (
                      <label key={o} className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-semibold ${chosen.includes(o) ? "border-pandan-600 bg-pandan-50 dark:bg-pandan-950" : "border-santan-300 dark:border-santan-700"}`}>
                        <input
                          type="checkbox"
                          className="size-4 accent-pandan-600"
                          checked={chosen.includes(o)}
                          onChange={(e) => setDetails((d) => ({ ...d, [field.key]: e.target.checked ? [...chosen, o] : chosen.filter((x) => x !== o) }))}
                        />
                        {optionLabel(field, o)}
                      </label>
                    ))}
                  </div>
                  {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
                </fieldset>
              );
            }
            return (
              <Field
                key={field.key}
                id={id}
                label={field.unit ? `${field.label} (${field.unit})` : field.label}
                type={field.type === "number" ? "number" : "text"}
                value={value === undefined ? "" : String(value)}
                onChange={(e) => setDetails((d) => ({ ...d, [field.key]: field.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value }))}
                error={error}
              />
            );
          })}
        </fieldset>
      ) : null}

      <fieldset className="listing-contacts grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-display text-lg font-black">{tc(t("How to reach you"))}</legend>
        {CONTACTS.map((c) => (
          <Field key={c.key} id={`contact-${c.key}`} label={tc(t(c.label))} type={c.type ?? "text"} value={contacts[c.key] ?? ""} onChange={(e) => setContacts((v) => ({ ...v, [c.key]: e.target.value }))} maxLength={190} error={errors[`contacts.${c.key}`]} hint={c.key === "website" ? websiteHint : c.hint ? t(c.hint) : undefined} />
        ))}
      </fieldset>

      {place.has_landing_page && contacts.website?.trim() ? (
        <fieldset className="listing-profile-button flex flex-col gap-3">
          <legend className="mb-1 font-display text-lg font-black">{tc(t("Main button on your page"))}</legend>
          <p className="text-sm text-santan-600 dark:text-santan-300">{t("You have your own website and a landing page here. Choose which one the big button on your page opens.")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {PROFILE_BUTTONS.map((choice) => (
              <label
                key={choice.key}
                className={`profile-button-choice flex cursor-pointer gap-3 rounded-card border p-4 ${profileButton === choice.key ? "border-pandan-600 bg-pandan-50 dark:bg-pandan-950" : "border-santan-300 dark:border-santan-700"}`}
              >
                <input type="radio" name="profile_button" className="mt-1 size-4 accent-pandan-600" checked={profileButton === choice.key} onChange={() => setProfileButton(choice.key)} />
                <span className="flex flex-col gap-1">
                  <span className="font-bold">{tc(t(choice.label))}</span>
                  <span className="text-sm text-santan-600 dark:text-santan-300">{t(choice.hint)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {branches.map((branch, i) => (
        <fieldset key={branch.id} className="listing-branch flex flex-col gap-4 rounded-card border border-santan-200 p-4 dark:border-santan-800">
          <legend className="px-1 font-display text-lg font-black">{branch.label ?? (branches.length > 1 ? tc(t("Branch {number}", { number: i + 1 })) : tc(t("Your shop")))}</legend>
          <p className="text-sm text-santan-600 dark:text-santan-300">{branch.address}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`branch-${i}-phone`} label={tc(t("Phone for this branch"))} type="tel" value={branch.phone} onChange={(e) => setBranch(i, { phone: e.target.value })} maxLength={30} error={errors[`locations.${i}.phone`]} />
            <Field id={`branch-${i}-note`} label={tc(t("Note about hours"))} value={branch.hours_note} onChange={(e) => setBranch(i, { hours_note: e.target.value })} maxLength={200} placeholder={t("e.g. Closed on public holidays")} error={errors[`locations.${i}.hours_note`]} />
          </div>
          <HoursEditor id={`branch-${i}-hours`} value={branch.hours} onChange={(hours) => setBranch(i, { hours })} />
          {Object.entries(errors)
            .filter(([k]) => k.startsWith(`locations.${i}.hours`))
            .map(([k, v]) => (
              <p key={k} className="text-sm text-red-700 dark:text-red-400" role="alert">
                {v}
              </p>
            ))}
        </fieldset>
      ))}

      <div className="sticky bottom-20 z-10 md:bottom-4">
        <SubmitButton busy={busy}>{tc(t("Save changes"))}</SubmitButton>
      </div>
    </form>
  );
}
