import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/*
  Small key-value storage. On a phone it uses the encrypted keychain / keystore (expo-secure-store),
  so the sign-in token is not readable by other apps. In a web browser it falls back to localStorage.
  Keys may only use letters, numbers, ".", "-" and "_".
*/

const web = Platform.OS === "web";

export async function getItem(key: string): Promise<string | null> {
  try {
    if (web) return globalThis.localStorage?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function setItem(key: string, value: string | null): Promise<void> {
  try {
    if (web) {
      if (value === null) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    /* storage blocked: the reader signs in again next time */
  }
}

export async function getJson<T>(key: string): Promise<T | null> {
  const raw = await getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const setJson = (key: string, value: unknown) => setItem(key, value === null ? null : JSON.stringify(value));
