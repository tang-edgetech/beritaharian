/** In a browser: download the text as a file with the given name. */
export async function saveTextFile(text: string, filename: string, mimeType: string): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // give the browser a moment to start the download before letting the file go
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}
