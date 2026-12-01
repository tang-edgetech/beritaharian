import type { Query } from "@cendol/api-client";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";

interface PageMeta {
  current_page: number;
  last_page: number;
  total: number;
}

interface Page<T> {
  data: T[];
  meta: PageMeta;
}

interface ListState<T> {
  key: string | null;
  items: T[];
  meta: PageMeta | null;
  error: string | null;
}

export interface PagedList<T> {
  items: T[];
  meta: PageMeta | null;
  /** first page for the current filters is on its way */
  loading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: string | null;
  /** next page (infinite scroll); does nothing on the last page */
  loadMore: () => void;
  /** first page again (pull to refresh) */
  refresh: () => Promise<void>;
}

/**
 * A list from a paginated API address (?page=1, 2, …) for infinite scrolling.
 * Changing the query starts again from page 1.
 */
export function usePagedList<T>(path: string | null, query: Query = {}, idOf: (item: T) => string): PagedList<T> {
  const queryJson = JSON.stringify(query);
  const key = path === null ? null : `${path}?${queryJson}`;
  const [list, setList] = useState<ListState<T>>({ key: null, items: [], meta: null, error: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPage = useCallback(
    (page: number, signal?: AbortSignal) => (path === null ? Promise.reject(new Error("no address")) : api.get<Page<T>>(path, { ...(JSON.parse(queryJson) as Query), page }, signal)),
    [path, queryJson],
  );

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    fetchPage(1, controller.signal)
      .then((r) => setList({ key, items: r.data, meta: r.meta, error: null }))
      .catch((e) => {
        if (!controller.signal.aborted) setList({ key, items: [], meta: null, error: errorMessage(e) });
      });
    return () => controller.abort();
  }, [key, fetchPage]);

  const current = list.key === key;

  const loadMore = useCallback(() => {
    if (!current || loadingMore || !list.meta || list.meta.current_page >= list.meta.last_page) return;
    setLoadingMore(true);
    fetchPage(list.meta.current_page + 1)
      .then((r) =>
        setList((l) => {
          if (l.key !== key) return l;
          const seen = new Set(l.items.map(idOf));
          return { ...l, items: [...l.items, ...r.data.filter((item) => !seen.has(idOf(item)))], meta: r.meta, error: null };
        }),
      )
      .catch((e) => setList((l) => ({ ...l, error: errorMessage(e) })))
      .finally(() => setLoadingMore(false));
  }, [current, loadingMore, list.meta, fetchPage, key, idOf]);

  const refresh = useCallback(async () => {
    if (key === null) return;
    setRefreshing(true);
    try {
      const r = await fetchPage(1);
      setList({ key, items: r.data, meta: r.meta, error: null });
    } catch (e) {
      setList((l) => ({ ...l, error: errorMessage(e) }));
    } finally {
      setRefreshing(false);
    }
  }, [key, fetchPage]);

  return {
    items: current ? list.items : [],
    meta: current ? list.meta : null,
    loading: key !== null && !current,
    loadingMore,
    refreshing,
    error: current ? list.error : null,
    loadMore,
    refresh,
  };
}
