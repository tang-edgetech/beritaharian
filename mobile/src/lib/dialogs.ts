import { Alert, Platform } from "react-native";
import { t } from "@/i18n";

/*
  Confirm and notice dialogs. React Native's Alert does nothing in a web browser,
  so on web these use the browser's own confirm() and alert().
*/

export function confirmAction(options: { title: string; message: string; confirmLabel: string; cancelLabel?: string; destructive?: boolean }): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(globalThis.confirm?.(`${options.title}\n\n${options.message}`) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      options.title,
      options.message,
      [
        { text: options.cancelLabel ?? t("Cancel"), style: "cancel", onPress: () => resolve(false) },
        { text: options.confirmLabel, style: options.destructive ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function notice(title: string, message: string) {
  if (Platform.OS === "web") {
    globalThis.alert?.(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}
