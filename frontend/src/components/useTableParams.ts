import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import type { SortDir } from './DataTable';

type Change = Record<string, string | number | null>;

/**
 * A table's search, sort, page and filter, kept in the page's address so back,
 * refresh and links such as /deals?stage=won work. Defaults stay out of the address.
 */
export function useTableParams(filterKey?: string) {
  const [params, setParams] = useSearchParams();
  // React Router's setSearchParams builds on the params of the last render, so two changes before
  // the next render, such as a sort just as a typed search lands, would undo each other.
  // Each change builds on the newest params instead.
  const newest = useRef(params);
  useEffect(() => {
    newest.current = params;
  }, [params]);
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? 'name';
  const dir: SortDir = params.get('dir') === 'desc' ? 'desc' : 'asc';
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const filter = filterKey ? (params.get(filterKey) ?? '') : '';

  function update(change: Change, replace = false) {
    const next = new URLSearchParams(newest.current);
    for (const [key, value] of Object.entries(change)) {
      const isDefault =
        value === null ||
        value === '' ||
        (key === 'page' && value === 1) ||
        (key === 'dir' && value === 'asc') ||
        (key === 'sort' && value === 'name');
      if (isDefault) next.delete(key);
      else next.set(key, String(value));
    }
    newest.current = next;
    setParams(next, { replace });
  }

  return {
    q,
    sort,
    dir,
    page,
    filter,
    /** Typing doesn't add to the history, so back leaves the page as expected. */
    setSearch: (value: string) => update({ q: value, page: null }, true),
    setSort: (value: string, direction: SortDir) => update({ sort: value, dir: direction, page: null }),
    setPage: (value: number, replace = false) => update({ page: value }, replace),
    setFilter: (value: string) => update({ [filterKey ?? 'filter']: value, page: null }),
  };
}
