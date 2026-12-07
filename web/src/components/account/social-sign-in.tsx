"use client";

import { Sentence, TextLink } from "@/components/account/auth-ui";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { baseUrl, readerApi } from "@/lib/auth";
import { useEffect, useState } from "react";

type Provider = "google" | "facebook" | "apple";

const NAMES: Record<Provider, string> = { google: "Google", facebook: "Facebook", apple: "Apple" };

/** Each company's own mark, as their sign-in guidelines ask. */
function ProviderMark({ provider }: { provider: Provider }) {
  if (provider === "google") {
    return (
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
    );
  }
  if (provider === "facebook") {
    return (
      <svg viewBox="0 0 24 24" className="size-5 fill-[#1877F2]" aria-hidden>
        <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden>
      <path d="M16.37 12.6c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.89-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.89 2.65 3.24 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.38.81 1.4-.02 2.29-1.27 3.14-2.53.99-1.45 1.4-2.86 1.42-2.93-.03-.01-2.72-1.04-2.75-4.13zM13.79 4.97c.72-.87 1.2-2.07 1.07-3.27-1.03.04-2.28.69-3.02 1.55-.66.77-1.24 2-1.09 3.18 1.15.09 2.32-.58 3.04-1.46z" />
    </svg>
  );
}

/**
 * "Continue with Google / Facebook / Apple" on the sign-in and sign-up pages. Only providers switched on in the API
 * (keys set) get a button, so nothing shows until then. The button is a plain link to the API, which hands over to the provider.
 */
export function SocialSignIn({ remember = false }: { remember?: boolean }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [providers, setProviders] = useState<Provider[]>([]);

  useEffect(() => {
    let live = true;
    readerApi
      .get<{ data: Provider[] }>("auth/social/providers")
      .then((result) => live && setProviders(result.data))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  if (!providers.length) return null;
  const query = new URLSearchParams({ lang, ...(remember ? { remember: "1" } : {}) }).toString();

  return (
    <div className="social-sign-in flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {providers.map((p) => (
          <li key={p}>
            <a
              href={`${baseUrl}/auth/social/${p}/redirect?${query}`}
              className={`social-button is-${p} flex h-12 w-full items-center justify-center gap-3 rounded-full border text-sm font-bold ${
                p === "apple"
                  ? "border-black bg-black text-white hover:bg-gula-900 dark:border-white dark:bg-white dark:text-black"
                  : "border-santan-300 bg-white text-gula-900 hover:bg-santan-50 dark:border-santan-600 dark:bg-santan-900 dark:text-coconut dark:hover:bg-santan-800"
              }`}
            >
              <ProviderMark provider={p} />
              {tc(t("Continue with {provider}", { provider: NAMES[p] }))}
            </a>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-santan-500 dark:text-santan-400">
        <Sentence
          text={t("New here? Continuing creates your account and means you accept our {terms} and {privacy}.")}
          parts={{
            terms: <TextLink href="/terms">{t("Terms of use")}</TextLink>,
            privacy: <TextLink href="/privacy">{t("Privacy notice")}</TextLink>,
          }}
        />
      </p>
      <div className="flex items-center gap-3 text-xs font-semibold text-santan-500 uppercase" aria-hidden>
        <span className="h-px flex-1 bg-santan-200 dark:bg-santan-700" />
        {t("or")}
        <span className="h-px flex-1 bg-santan-200 dark:bg-santan-700" />
      </div>
    </div>
  );
}
