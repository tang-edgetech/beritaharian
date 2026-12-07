"use client";

import { readerApi } from "./auth";

/*
  Files that need the reader's sign-in (invoice and receipt PDFs). The token can't go in a plain link,
  so the file is fetched with it and handed to the browser to save.
*/

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // give the browser a moment to start the download before the file is let go
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** Downloads an API file as the signed-in reader. Throws ApiError with a plain message on failure. */
export async function downloadAsReader(path: string, fallbackName: string) {
  // Chrome blocks downloads on pages that aren't on HTTPS ("insecure download blocked"); a PDF can still be
  // opened in its own tab, where the browser's viewer has Download and Print buttons. Open the tab inside the click.
  const viewer = !window.isSecureContext && fallbackName.toLowerCase().endsWith(".pdf") ? window.open("", "_blank") : null;
  try {
    const { blob, filename } = await readerApi.download(path);
    if (viewer) {
      viewer.location.href = URL.createObjectURL(blob);
      return;
    }
    saveBlob(blob, filename && filename !== "download" ? filename : fallbackName);
  } catch (error) {
    viewer?.close();
    throw error;
  }
}
