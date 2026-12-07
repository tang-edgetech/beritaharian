"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { readerApi, useRequireReader } from "@/lib/auth";
import type { MyPlacePhoto, PhotoSubmissionStatus, PlaceDetail } from "@cendol/api-client";
import { CircleAlert, CircleCheck, Clock, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FormPage } from "./form-bits";

/** Must match the API (PlacePhotoController and PhotoQuality). */
const MAX_BYTES = 10 * 1024 * 1024;
const MIN_WIDTH = 800;
const MIN_HEIGHT = 600;
const MAX_RATIO = 3;
/** Bigger photos are shrunk on the phone first, so uploads are quick on mobile data. */
const MAX_EDGE = 2560;
const MAX_FILES = 10;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type ItemState = "checking" | "ready" | "uploading" | "sent" | "failed" | "refused";

interface Item {
  key: string;
  file: File;
  preview: string;
  caption: string;
  state: ItemState;
  note: string | null;
}

const STATUS_TEXT: Record<PhotoSubmissionStatus, { label: string; className: string }> = {
  pending: { label: msg("Waiting for a check"), className: "bg-marigold-100 text-gula-900 dark:bg-gula-800 dark:text-marigold-200" },
  approved: { label: msg("On the page"), className: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-200" },
  rejected: { label: msg("Not used"), className: "bg-santan-200 text-santan-700 dark:bg-santan-800 dark:text-santan-200" },
};

function size(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

/** Checks a photo before upload; shrinks very large ones to a JPEG. Returns the file to send, or a reason it can't be used. */
async function prepare(file: File, t: ReturnType<typeof useT>): Promise<{ file: File } | { reason: string }> {
  if (!TYPES.includes(file.type)) return { reason: t("Please choose a JPG, PNG or WebP photo.") };
  if (file.size > MAX_BYTES) return { reason: t("This photo is {size}. Please choose one under 10 MB.", { size: size(file.size) }) };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { reason: t("We couldn't open this photo. Please choose another one.") };
  }
  const { width, height } = bitmap;
  if (width < MIN_WIDTH || height < MIN_HEIGHT) {
    // a portrait photo needs the same detail, just turned
    if (!(height >= MIN_WIDTH && width >= MIN_HEIGHT)) {
      bitmap.close();
      return { reason: t("This photo is only {w} × {h} pixels. Please use one at least 800 × 600, so it looks sharp on the page.", { w: width, h: height }) };
    }
  }
  if (Math.max(width, height) / Math.min(width, height) > MAX_RATIO) {
    bitmap.close();
    return { reason: t("This photo is very long and thin. Please send a normal photo, not a panorama or screenshot.") };
  }
  const longest = Math.max(width, height);
  if (longest <= MAX_EDGE) {
    bitmap.close();
    return { file };
  }
  const scale = MAX_EDGE / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) return { file };
  return { file: new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) };
}

/**
 * Readers add photos of a place. Each photo is checked here (type, size, dimensions) and again on the server
 * (sharpness, light, duplicates), then waits for our team before it shows on the place page.
 */
export function AddPhotosForm({ place, base }: { place: PlaceDetail; base: string }) {
  const t = useT();
  const tc = useTitleCase();
  const ready = useRequireReader(`${base}/add-photos`);
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [mine, setMine] = useState<MyPlacePhoto[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const endpoint = `me/places/${encodeURIComponent(place.slug)}/photos`;

  const loadMine = useCallback(() => {
    readerApi
      .get<{ data: MyPlacePhoto[] }>(endpoint)
      .then((r) => setMine(r.data))
      .catch(() => setMine([]));
  }, [endpoint]);

  useEffect(() => {
    if (ready) loadMine();
  }, [ready, loadMine]);

  // free the previews when leaving
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const update = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  async function add(files: File[]) {
    setMessage(null);
    const room = MAX_FILES - items.filter((i) => i.state !== "sent").length;
    if (files.length > room) setMessage({ tone: "error", text: t("You can add up to {count} photos at a time.", { count: MAX_FILES }) });
    const fresh = files.slice(0, Math.max(0, room)).map<Item>((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, preview, caption: "", state: "checking", note: null };
    });
    setItems((list) => [...list, ...fresh]);
    for (const item of fresh) {
      const result = await prepare(item.file, t);
      if ("reason" in result) update(item.key, { state: "refused", note: result.reason });
      else update(item.key, { state: "ready", file: result.file, note: result.file !== item.file ? t("Made smaller for a quicker upload ({size})", { size: size(result.file.size) }) : null });
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    void add(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void add(Array.from(event.dataTransfer.files));
  }

  async function send() {
    const queue = items.filter((i) => i.state === "ready" || i.state === "failed");
    if (!queue.length) return;
    setBusy(true);
    setMessage(null);
    let sent = 0;
    // one at a time, so a weak connection doesn't fail them all
    for (const item of queue) {
      update(item.key, { state: "uploading", note: null });
      try {
        await readerApi.upload(endpoint, { photo: item.file, caption: item.caption.trim() || null });
        update(item.key, { state: "sent", note: null });
        sent++;
      } catch (error) {
        update(item.key, { state: "failed", note: errorMessage(error) });
      }
    }
    setBusy(false);
    if (sent) {
      setMessage({ tone: "success", text: sent === 1 ? t("Thanks! Our team will check your photo before it shows on the page.") : t("Thanks! Our team will check your {count} photos before they show on the page.", { count: sent }) });
      loadMine();
    }
  }

  if (!ready) return <div className="site-container h-96 animate-pulse py-6" aria-busy />;

  const waiting = items.filter((i) => i.state === "ready" || i.state === "failed").length;

  return (
    <FormPage
      back={base}
      backLabel={t("Back to {name}", { name: place.name })}
      title={t("Add photos of {name}", { name: place.name })}
      lead={t("Help others see what it's like. Our team checks every photo before it shows on the page, with your first name.")}
    >
      <div className="add-photos flex flex-col gap-5">
        {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`photo-drop flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center transition-colors ${dragging ? "border-pandan-600 bg-pandan-50 dark:bg-pandan-950" : "border-santan-300 hover:border-santan-500 dark:border-santan-700"}`}
        >
          <ImagePlus className="size-8 text-santan-500" aria-hidden />
          <span className="font-bold text-gula-900 dark:text-coconut">{tc(t("Choose photos or drop them here"))}</span>
          <span className="text-sm text-santan-600 dark:text-santan-300">{t("JPG, PNG or WebP · up to 10 MB each · at least 800 × 600 · up to {count} at a time", { count: MAX_FILES })}</span>
          <input ref={input} id={inputId} type="file" accept={TYPES.join(",")} multiple className="sr-only" onChange={onPick} />
        </label>

        <ul className="photo-rules grid gap-1 text-sm text-santan-700 sm:grid-cols-2 dark:text-santan-200">
          <li>✓ {t("Photos you took yourself, at this place")}</li>
          <li>✓ {t("Sharp and well lit: food, the shop front, inside")}</li>
          <li>✗ {t("No faces of other people, menus copied from the web, or screenshots")}</li>
          <li>✗ {t("No receipts, car plates or anything private")}</li>
        </ul>

        {items.length ? (
          <ul className="photo-queue flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.key} className="photo-queue-item flex gap-3 rounded-xl border border-santan-200 p-3 dark:border-santan-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.preview} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{item.file.name}</span>
                    <ItemBadge state={item.state} />
                  </div>
                  {item.state === "ready" || item.state === "failed" ? (
                    <input
                      type="text"
                      value={item.caption}
                      maxLength={200}
                      onChange={(e) => update(item.key, { caption: e.target.value })}
                      placeholder={t("Caption (optional), e.g. Cendol durian")}
                      aria-label={t("Caption for {name}", { name: item.file.name })}
                      className="h-10 w-full rounded-lg border border-santan-300 bg-white px-3 text-sm dark:border-santan-700 dark:bg-santan-950"
                    />
                  ) : null}
                  {item.note ? <p className={`text-xs ${item.state === "refused" || item.state === "failed" ? "text-red-700 dark:text-red-300" : "text-santan-600 dark:text-santan-300"}`}>{item.note}</p> : null}
                </div>
                {item.state !== "uploading" && item.state !== "sent" ? (
                  <button
                    type="button"
                    onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
                    title={t("Remove this photo")}
                    aria-label={t("Remove this photo")}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-santan-500 hover:bg-santan-100 hover:text-red-700 dark:hover:bg-santan-800"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        <button
          type="button"
          onClick={send}
          disabled={busy || !waiting}
          className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-full bg-gula-900 px-6 font-bold text-coconut hover:bg-gula-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-marigold-400 dark:text-gula-900 dark:hover:bg-marigold-300"
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Upload className="size-5" aria-hidden />}
          {waiting > 1 ? tc(t("Send {count} photos", { count: waiting })) : tc(t("Send photo"))}
        </button>

        <section className="my-place-photos flex flex-col gap-3 border-t border-santan-200 pt-5 dark:border-santan-800" aria-labelledby="my-photos-title">
          <h2 id="my-photos-title" className="font-display text-lg font-black">
            {tc(t("Photos you sent for this place"))}
          </h2>
          {mine === null ? (
            <div className="h-20 animate-pulse rounded-xl bg-santan-100 dark:bg-santan-800" aria-busy />
          ) : mine.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {mine.map((p) => (
                <li key={p.id} className="flex flex-col gap-1.5">
                  {p.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumb} alt={p.caption ?? ""} className="aspect-square w-full rounded-lg object-cover" />
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-santan-100 text-xs text-santan-500 dark:bg-santan-800">{tc(t("Deleted"))}</div>
                  )}
                  <span className={`self-start rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_TEXT[p.status].className}`}>{tc(t(STATUS_TEXT[p.status].label))}</span>
                  {p.reason ? <span className="text-xs text-santan-600 dark:text-santan-300">{p.reason}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-santan-600 dark:text-santan-300">{t("None yet.")}</p>
          )}
        </section>
      </div>
    </FormPage>
  );
}

function ItemBadge({ state }: { state: ItemState }) {
  const t = useT();
  const tc = useTitleCase();
  const map: Record<ItemState, { icon: typeof Clock; text: string; className: string; spin?: boolean }> = {
    checking: { icon: Loader2, text: t("Checking"), className: "text-santan-600", spin: true },
    ready: { icon: CircleCheck, text: t("Ready"), className: "text-pandan-700 dark:text-pandan-300" },
    uploading: { icon: Loader2, text: t("Sending"), className: "text-santan-600", spin: true },
    sent: { icon: Clock, text: t("Sent, waiting for a check"), className: "text-pandan-700 dark:text-pandan-300" },
    failed: { icon: CircleAlert, text: t("Not sent"), className: "text-red-700 dark:text-red-300" },
    refused: { icon: CircleAlert, text: t("Can't use"), className: "text-red-700 dark:text-red-300" },
  };
  const s = map[state];
  const Icon = s.icon;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-bold ${s.className}`}>
      <Icon className={`size-4 ${s.spin ? "animate-spin" : ""}`} aria-hidden />
      {tc(s.text)}
    </span>
  );
}
