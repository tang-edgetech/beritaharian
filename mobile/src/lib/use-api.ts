import type { Query } from "@cendol/api-client";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage, isNotFound } from "./api";

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  notFound: boolean;
  loading: boolean;
  refreshing: boolean;
  /** load again (pull to refresh) */
  refresh: () => Promise<void>;
}

interface Answer<T> {
  key: string | null;
  data: T | null;
  error: string | null;
  notFound: boolean;
}

/**
 * GETs one API address and keeps the answer, with loading, error and pull-to-refresh states.
 * "Loading" is simply "the answer we have is for a different address", so changing filters needs no extra state.
 */
export function useApi<T>(path: string | null, query?: Query): ApiState<T> {
  const queryJson = JSON.stringify(query ?? {});
  const key = path === null ? null : `${path}?${queryJson}`;
  const [answer, setAnswer] = useState<Answer<T>>({ key: null, data: null, error: null, notFound: false });
  const [refreshing, setRefreshing] = useState(false);

  const fetchAnswer = useCallback(
    async (signal?: AbortSignal): Promise<Answer<T> | null> => {
      if (path === null) return null;
      const id = `${path}?${queryJson}`;
      try {
        const data = await api.get<T>(path, JSON.parse(queryJson) as Query, signal);
        return { key: id, data, error: null, notFound: false };
      } catch (e) {
        if (signal?.aborted) return null;
        return { key: id, data: null, error: errorMessage(e), notFound: isNotFound(e) };
      }
    },
    [path, queryJson],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchAnswer(controller.signal).then((next) => {
      if (next && !controller.signal.aborted) setAnswer(next);
    });
    return () => controller.abort();
  }, [fetchAnswer]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const next = await fetchAnswer();
    // keep what we had if a refresh fails, and show the problem
    if (next) setAnswer((current) => (next.error && current.data ? { ...current, error: next.error } : next));
    setRefreshing(false);
  }, [fetchAnswer]);

  const current = answer.key === key;
  return {
    data: current || answer.data ? answer.data : null,
    error: current ? answer.error : null,
    notFound: current && answer.notFound,
    loading: key !== null && !current,
    refreshing,
    refresh,
  };
}
