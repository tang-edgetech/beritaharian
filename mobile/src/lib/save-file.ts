import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { t } from "@/i18n";

/**
 * Hands a text file to the reader on a phone: writes it to the app's cache and opens the share sheet,
 * so they can save it to Files, Drive or email it to themselves. (save-file.web.ts downloads it in a browser.)
 * Returns false when this phone can't share files.
 */
export async function saveTextFile(text: string, filename: string, mimeType: string): Promise<boolean> {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, {
    mimeType,
    UTI: mimeType === "application/json" ? "public.json" : undefined,
    dialogTitle: t("Save your file"),
  });
  return true;
}
