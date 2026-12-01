import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import type { LocalFile } from "@/lib/api";
import { t as translateNow, useT } from "@/i18n";
import { fileSize } from "@/lib/format";
import { radius, space, useColors } from "@/lib/theme";
import { AppText, Button, IconButton } from "./ui";

/*
  Photos, videos, voice notes and PDFs for a report: camera, gallery or files,
  with the same checks as the website's evidence picker before anything is sent.
*/

export const EVIDENCE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "heif", "mp4", "mov", "webm", "3gp", "m4a", "mp3", "aac", "wav", "ogg", "pdf"];

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/3gpp": "3gp",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "application/pdf": "pdf",
};

function kindOf(mime: string, ext: string): LocalFile["kind"] {
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext)) return "image";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm", "3gp"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["m4a", "mp3", "aac", "wav", "ogg"].includes(ext)) return "audio";
  return "document";
}

/** Gives every picked file a sensible name with an extension the API accepts (camera files often have none). */
function toLocalFile(input: { uri: string; name?: string | null; mimeType?: string | null; size?: number | null; file?: Blob; fallbackKind: "image" | "video" | "document" }): LocalFile {
  const mime = input.mimeType ?? (input.fallbackKind === "video" ? "video/mp4" : input.fallbackKind === "image" ? "image/jpeg" : "application/octet-stream");
  let name = input.name ?? input.uri.split("/").pop()?.split("?")[0] ?? "file";
  let ext = name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "";
  if (!ext || !EVIDENCE_EXTENSIONS.includes(ext)) {
    const guessed = MIME_EXT[mime];
    if (guessed) {
      ext = guessed;
      name = `${name.replace(/\.[^.]*$/, "") || "file"}.${ext}`;
    }
  }
  return { uri: input.uri, name, mimeType: mime, size: input.size ?? null, kind: kindOf(mime, ext), file: input.file };
}

/** Checks files against the limits; returns the ones to keep and a plain message about any left out. */
export function checkEvidence(current: LocalFile[], picked: LocalFile[], maxFiles: number, maxFileMb: number): { files: LocalFile[]; problem: string | null } {
  const t = translateNow;
  const kept = [...current];
  const problems: string[] = [];
  for (const file of picked) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!EVIDENCE_EXTENSIONS.includes(ext)) problems.push(t("“{name}” isn't a photo, video, voice recording or PDF, so we left it out.", { name: file.name }));
    else if (file.size && file.size > maxFileMb * 1024 * 1024) problems.push(t("“{name}” is {size}. Each file can be up to {max} MB.", { name: file.name, size: fileSize(file.size), max: maxFileMb }));
    else if (kept.length >= maxFiles) problems.push(t("You can add up to {max} files, so “{name}” was left out.", { max: maxFiles, name: file.name }));
    else if (!kept.some((k) => k.uri === file.uri)) kept.push(file);
  }
  return { files: kept, problem: problems.length ? problems.join(" ") : null };
}

const KIND_ICON = { image: "image-outline", video: "videocam-outline", audio: "mic-outline", document: "document-text-outline" } as const;

export function EvidencePicker({ label, files, onChange, maxFiles, maxFileMb, error }: { label: string; files: LocalFile[]; onChange: (files: LocalFile[]) => void; maxFiles: number; maxFileMb: number; error?: string }) {
  const colors = useColors();
  const t = useT();
  const [problem, setProblem] = useState<string | null>(null);
  const full = files.length >= maxFiles;

  function add(picked: LocalFile[]) {
    const result = checkEvidence(files, picked, maxFiles, maxFileMb);
    setProblem(result.problem);
    onChange(result.files);
  }

  const fromAsset = (a: ImagePicker.ImagePickerAsset) =>
    toLocalFile({ uri: a.uri, name: a.fileName, mimeType: a.mimeType, size: a.fileSize, file: a.file, fallbackKind: a.type === "video" ? "video" : "image" });

  async function takePhoto() {
    if (Platform.OS !== "web") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setProblem(t("The camera is turned off for Cendol Satay. You can allow it in your phone's settings, or choose from your gallery."));
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: 0.8, videoMaxDuration: 60, exif: true });
    if (!result.canceled) add(result.assets.map(fromAsset));
  }

  async function fromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], allowsMultipleSelection: true, selectionLimit: Math.max(1, maxFiles - files.length), quality: 0.8, exif: true });
    if (!result.canceled) add(result.assets.map(fromAsset));
  }

  async function fromFiles() {
    const result = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "audio/*"], multiple: true, copyToCacheDirectory: true });
    if (!result.canceled) add(result.assets.map((a) => toLocalFile({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size, file: a.file, fallbackKind: "document" })));
  }

  return (
    <View style={styles.picker}>
      <AppText variant="label">{label}</AppText>
      {full ? null : (
        <View style={styles.buttons}>
          <Button small tone="secondary" icon="camera-outline" label={t("Camera")} onPress={() => void takePhoto()} accessibilityHint={t("Take a photo or video")} />
          <Button small tone="secondary" icon="images-outline" label={t("Gallery")} onPress={() => void fromGallery()} accessibilityHint={t("Choose photos or videos")} />
          <Button small tone="secondary" icon="document-attach-outline" label={t("PDF or voice note")} onPress={() => void fromFiles()} />
        </View>
      )}
      <AppText variant="small" faint>
        {t("Photos, videos, voice recordings or PDF. Up to {max} files, {size} MB each.", { max: maxFiles, size: maxFileMb })}
        {files.length ? ` ${t("{count} of {max} added.", { count: files.length, max: maxFiles })}` : ""}
      </AppText>
      {files.length ? (
        <View style={styles.grid}>
          {files.map((file, i) => (
            <View key={`${file.uri}-${i}`} style={[styles.item, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
              {file.kind === "image" ? (
                <Image source={{ uri: file.uri }} style={styles.preview} contentFit="cover" accessibilityIgnoresInvertColors />
              ) : (
                <View style={[styles.preview, styles.previewIcon]}>
                  <Ionicons name={KIND_ICON[file.kind]} size={28} color={colors.textMuted} />
                </View>
              )}
              <View style={styles.itemName}>
                <AppText variant="small" numberOfLines={1} style={{ flex: 1 }}>
                  {file.name}
                </AppText>
                <AppText variant="small" faint>
                  {fileSize(file.size)}
                </AppText>
              </View>
              <IconButton
                icon="close"
                label={t("Remove {name}", { name: file.name })}
                size={30}
                color="#fffaf0"
                background="rgba(51,25,11,0.8)"
                style={styles.remove}
                onPress={() => {
                  setProblem(null);
                  onChange(files.filter((_, j) => j !== i));
                }}
              />
            </View>
          ))}
        </View>
      ) : null}
      {problem || error ? (
        <AppText variant="small" color={colors.danger} accessibilityRole="alert">
          {problem ?? error}
        </AppText>
      ) : null}
    </View>
  );
}

/** The first error the API gave for any of the files (files, files.0, files.1…). */
export function filesError(errors: Record<string, string>): string | undefined {
  return errors.files ?? Object.entries(errors).find(([k]) => k.startsWith("files."))?.[1];
}

const styles = StyleSheet.create({
  picker: { gap: space.sm },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  item: { width: "48%", borderRadius: radius.control + 2, borderWidth: 1, overflow: "hidden" },
  preview: { width: "100%", aspectRatio: 16 / 10 },
  previewIcon: { alignItems: "center", justifyContent: "center" },
  itemName: { flexDirection: "row", gap: 4, paddingHorizontal: space.sm, paddingVertical: 6 },
  remove: { position: "absolute", top: 6, right: 6 },
});
