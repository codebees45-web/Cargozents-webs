import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';

/**
 * One page of an admin list from the server. Filters, search and sort go
 * in `params`; changing them goes back to page 1. Responses that arrive
 * after a newer request are ignored.
 */
export default function useServerList(url, params, { key, pageSize = 25 } = {}) {
  const paramsKey = JSON.stringify(params || {});
  const [paging, setPaging] = useState({ key: paramsKey, page: 1 });
  const page = paging.key === paramsKey ? paging.page : 1;
  const [state, setState] = useState({ rows: null, total: 0, pages: 1, failed: null });
  const latest = useRef(0);

  const load = useCallback(async () => {
    const id = ++latest.current;
    try {
      const { data } = await api.get(url, { params: { ...JSON.parse(paramsKey), page, limit: pageSize } });
      if (id !== latest.current) return;
      setState({ rows: data[key] || [], total: data.total ?? 0, pages: data.pages ?? 1, failed: null });
    } catch (err) {
      if (id !== latest.current) return;
      setState((s) => ({ ...s, failed: err?.response?.status === 403 ? 'forbidden' : 'error' }));
    }
  }, [url, paramsKey, page, pageSize, key]);

  useEffect(() => {
    load();
  }, [load]);

  const setPage = useCallback((next) => setPaging({ key: paramsKey, page: next }), [paramsKey]);
  const patchRow = useCallback(
    (id, next) => setState((s) => ({ ...s, rows: s.rows?.map((r) => (r._id === id ? { ...r, ...next } : r)) })),
    []
  );

  return {
    rows: state.rows || [],
    total: state.total,
    pages: state.pages,
    failed: state.failed,
    loading: state.rows === null && !state.failed,
    page,
    pageSize,
    setPage,
    reload: load,
    patchRow,
  };
}
