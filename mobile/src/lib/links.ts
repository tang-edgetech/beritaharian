import { Alert, Linking } from "react-native";
import { t } from "@/i18n";

/* Phone, WhatsApp, web and map links, the same rules as the website's lib/place-links.ts. */

export function telUrl(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

/** WhatsApp link from a Malaysian number like 012-345 6789. */
export function whatsappUrl(number: string): string {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `6${digits}`;
  return `https://wa.me/${digits}`;
}

export function webUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Opens a link in the right app, with a friendly message if the phone can't. */
export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(t("Can't open that"), t("Your phone doesn't have an app for this link."));
  }
}
