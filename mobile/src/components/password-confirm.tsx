import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { AppText, Button, TextField } from "@/components/ui";
import { useT } from "@/i18n";
import { radius, space, useColors } from "@/lib/theme";

/**
 * A popup that asks for the reader's password before a risky step (closing the account).
 * React Native's Alert can't hold a text box on Android or the web, so this is a small modal instead.
 */
export function PasswordConfirm({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string;
  onConfirm: (password: string) => void;
  onCancel: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const cancelText = cancelLabel ?? t("Cancel");
  const [password, setPassword] = useState("");

  function cancel() {
    if (busy) return;
    setPassword("");
    onCancel();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView style={styles.backdropHolder} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={cancel} accessibilityRole="button" accessibilityLabel={cancelText} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]} accessibilityViewIsModal accessibilityRole="alert">
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          <AppText muted>{message}</AppText>
          <TextField
            label={t("Your password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            autoFocus
            error={error}
            onSubmitEditing={() => !busy && onConfirm(password)}
          />
          <View style={styles.actions}>
            <Button label={confirmLabel} tone="danger" icon="trash-outline" busy={busy} onPress={() => onConfirm(password)} />
            <Button label={cancelText} tone="secondary" disabled={busy} onPress={cancel} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropHolder: { flex: 1, justifyContent: "center", padding: space.lg },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(23,20,17,0.55)" },
  sheet: { borderRadius: radius.card, padding: space.xl, gap: space.md, width: "100%", maxWidth: 440, alignSelf: "center" },
  actions: { gap: space.sm },
});
