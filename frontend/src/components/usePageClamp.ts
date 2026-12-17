import { useEffect } from 'react';

/** After deleting the last row of the last page, go back to the page that's left. */
export function usePageClamp(
  data: { items: unknown[]; total: number; page_size: number } | undefined,
  page: number,
  setPage: (page: number, replace?: boolean) => void,
) {
  useEffect(() => {
    if (!data || data.items.length > 0 || data.total === 0 || page <= 1) return;
    setPage(Math.max(1, Math.ceil(data.total / data.page_size)), true);
  }, [data, page, setPage]);
}
