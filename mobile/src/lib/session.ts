import type { AuthResult, User } from "@cendol/api-client";
import { useSyncExternalStore } from "react";
import { getJson, getItem, setItem, setJson } from "./storage";

/*
  Who is signed in on this phone.
  The token is kept in secure storage (localStorage on web). A half-finished sign-in
  (waiting for an email code or a two-step code) lives in memory only, so closing the app forgets it.
*/

const TOKEN_KEY = "cendol.reader.token";
const USER_KEY = "cendol.reader.user";

export interface PendingSignIn {
  status: "verification_required" | "two_factor_required";
  token: string;
  destination?: string | null;
}

export type Reader = Pick<User, "name" | "email">;

export interface SessionState {
  /** false until the saved sign-in has been read at start-up */
  ready: boolean;
  token: string | null;
  user: Reader | null;
  pending: PendingSignIn | null;
}

let state: SessionState = { ready: false, token: null, user: null, pending: null };
const listeners = new Set<() => void>();

function update(next: Partial<SessionState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Where to go after signing in (only screens inside the app). */
let returnTo: string | null = null;

export const session = {
  get: () => state,
  subscribe,
  /** The token to send: the half-finished sign-in's while a code is pending, otherwise the reader's. */
  requestToken: () => state.pending?.token ?? state.token,

  async load() {
    const [token, user] = await Promise.all([getItem(TOKEN_KEY), getJson<Reader>(USER_KEY)]);
    update({ ready: true, token, user: token ? user : null });
  },

  signIn(token: string, user: Pick<User, "name" | "email">) {
    update({ token, user: { name: user.name, email: user.email }, pending: null });
    void setItem(TOKEN_KEY, token);
    void setJson(USER_KEY, { name: user.name, email: user.email });
  },

  updateUser(user: Pick<User, "name" | "email">) {
    update({ user: { name: user.name, email: user.email } });
    void setJson(USER_KEY, { name: user.name, email: user.email });
  },

  setPending(pending: PendingSignIn | null) {
    update({ pending });
  },

  clear() {
    if (!state.token && !state.user && !state.pending) return;
    update({ token: null, user: null, pending: null });
    void setItem(TOKEN_KEY, null);
    void setItem(USER_KEY, null);
  },

  rememberReturn(path: string) {
    if (path.startsWith("/") && !path.startsWith("//")) returnTo = path;
  },

  takeReturn(): string {
    const path = returnTo;
    returnTo = null;
    return path ?? "/account";
  },
};

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, session.get, session.get);
}

/** What to do after the API answers a sign-in, sign-up or code step. Returns the screen to open next. */
export function nextStepAfter(result: AuthResult): string {
  if (result.status === "authenticated") {
    session.signIn(result.token, result.user);
    return session.takeReturn();
  }
  session.setPending({
    status: result.status,
    token: result.token,
    destination: result.status === "verification_required" ? result.destination : null,
  });
  return result.status === "verification_required" ? "/verify" : "/two-factor";
}
