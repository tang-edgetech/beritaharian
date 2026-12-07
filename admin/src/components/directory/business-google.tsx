"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import type { BusinessFull, GoogleLink, GooglePlaceMatch, GooglePlaceSummary } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Link2, Link2Off, Loader2, Search, Star } from "lucide-react";
import { useState, type FormEvent } from "react";

function Rating({ rating, count }: { rating: number | null; count: number | null }) {
  if (rating === null) return <span className="text-sm text-muted-foreground">No Google rating yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="size-4 fill-marigold-400 text-marigold-500" aria-hidden />
      <strong>{rating.toFixed(1)}</strong>
      <span className="text-muted-foreground">({(count ?? 0).toLocaleString()} on Google)</span>
    </span>
  );
}

function Preview({ summary }: { summary: GooglePlaceSummary }) {
  return (
    <div className="google-preview flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Rating rating={summary.rating} count={summary.rating_count} />
        {summary.maps_url ? (
          <a href={summary.maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-2">
            Open on Google Maps <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      {summary.photos.length ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {summary.photos.map((p) => (
            <li key={p.url} className="flex flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="aspect-square w-full rounded-md object-cover" referrerPolicy="no-referrer" />
              <span className="truncate text-xs text-muted-foreground">{p.authors.map((a) => a.name).join(", ") || "Google user"}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Google has no photos for this place.</p>
      )}
    </div>
  );
}

/**
 * Links a place to its Google Maps listing. Only Google's place ID is kept here; the rating and photos
 * are fetched live and shown on the place page with Google's credit, as Google's terms ask.
 */
export function BusinessGoogle({ business }: { business: BusinessFull }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const key = ["directory-business-google", business.id];
  const link = useQuery({ queryKey: key, queryFn: () => api.get<{ data: GoogleLink }>(`admin/directory/businesses/${business.id}/google`).then((r) => r.data) });
  const [q, setQ] = useState(`${business.name} Melaka`);
  const [matches, setMatches] = useState<GooglePlaceMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  async function search(event: FormEvent) {
    event.preventDefault();
    setSearching(true);
    try {
      setMatches((await api.get<{ data: GooglePlaceMatch[] }>("admin/directory/google/search", { q })).data);
    } catch (error) {
      notify.error(error);
    } finally {
      setSearching(false);
    }
  }

  async function save(placeId: string | null) {
    if (placeId === null) {
      const ok = await confirm({ title: "Unlink from Google?", description: "Google's rating and photos disappear from the place page. You can link it again any time.", confirmLabel: "Unlink", danger: true });
      if (!ok) return;
    }
    setSaving(placeId ?? "unlink");
    try {
      const result = await api.put<{ message: string; data: GoogleLink }>(`admin/directory/businesses/${business.id}/google`, { place_id: placeId });
      queryClient.setQueryData(key, result.data);
      setMatches(null);
      notify.success(result.message);
    } catch (error) {
      notify.error(error);
    } finally {
      setSaving(null);
    }
  }

  if (link.isPending) return <Skeleton className="h-64 w-full rounded-xl" />;
  const state = link.data;

  return (
    <section className="business-google panel-card flex flex-col gap-5" aria-labelledby="business-google-title">
      <div>
        <h2 id="business-google-title" className="panel-card-title">
          Google Listing
        </h2>
        <p className="panel-card-description">Show this place&apos;s Google rating and up to 6 Google photos on its page, credited to Google and each photographer. Readers&apos; own reviews stay separate.</p>
      </div>

      {!state?.enabled ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Google listings are turned off. Ask whoever runs the server to add a Google Places API key as <code className="font-mono">GOOGLE_PLACES_KEY</code> in the server settings (.env), with the &quot;Places API (New)&quot; turned on.
        </p>
      ) : (
        <>
          {state.place_id ? (
            <div className="google-linked flex flex-col gap-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                  <Link2 className="size-4" aria-hidden /> Linked
                  <code className="truncate font-mono text-xs text-muted-foreground">{state.place_id}</code>
                </span>
                <Button variant="outline" size="sm" onClick={() => save(null)} disabled={saving !== null}>
                  {saving === "unlink" ? <Loader2 className="animate-spin" /> : <Link2Off />} Unlink
                </Button>
              </div>
              {state.summary ? <Preview summary={state.summary} /> : <p className="text-sm text-muted-foreground">Google didn&apos;t answer just now. The page leaves the Google box out until it does.</p>}
            </div>
          ) : null}

          <form onSubmit={search} className="google-search flex flex-col gap-2">
            <Label htmlFor="google-q">{state.place_id ? "Link a Different Google Place" : "Find This Place on Google"}</Label>
            <div className="flex gap-2">
              <Input id="google-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name and area, e.g. Kopitiam Ah Seng Jonker" />
              <Button type="submit" disabled={searching || q.trim().length < 3}>
                {searching ? <Loader2 className="animate-spin" /> : <Search />} Search
              </Button>
            </div>
          </form>

          {matches ? (
            matches.length ? (
              <ul className="google-matches flex flex-col divide-y rounded-lg border">
                {matches.map((m) => (
                  <li key={m.place_id} className="flex flex-wrap items-center gap-3 p-3">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{m.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{m.address}</span>
                      <Rating rating={m.rating} count={m.rating_count} />
                    </span>
                    {m.maps_url ? (
                      <a href={m.maps_url} target="_blank" rel="noreferrer" className="text-sm underline underline-offset-2" title="Check it on Google Maps in a new tab">
                        Check
                      </a>
                    ) : null}
                    <Button size="sm" onClick={() => save(m.place_id)} disabled={saving !== null || m.place_id === state.place_id}>
                      {saving === m.place_id ? <Loader2 className="animate-spin" /> : <Link2 />} {m.place_id === state.place_id ? "Linked" : "Link"}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing found. Try the name as it shows on Google Maps, with the area.</p>
            )
          ) : null}
        </>
      )}
    </section>
  );
}
