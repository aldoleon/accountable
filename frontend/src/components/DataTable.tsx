import { createColumnHelper, rowSortingFeature, tableFeatures, useTable, type RowData } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo, type MouseEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { pageRange } from '@/lib/format';
import { cn } from '@/lib/utils';

export type SortDir = 'asc' | 'desc';
export type ColumnMeta = {
  /** Numbers and money line up on the right. */
  align?: 'left' | 'right';
  /** A fixed width, such as "120px". */
  width?: string;
  className?: string;
};

export const features = tableFeatures({ rowSortingFeature, columnMeta: {} as ColumnMeta });
export type Features = typeof features;
export function columnHelper<T extends RowData>() {
  return createColumnHelper<Features, T>();
}

/** A column as the helper's `columns()` makes them, each with its own value type. */
export type Column<T extends RowData> = ReturnType<ReturnType<typeof columnHelper<T>>['columns']>[number];

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

function SortIcon({ sorted }: { sorted: SortDir | null }) {
  if (sorted === 'asc') return <ArrowUp aria-hidden="true" className="size-3.5" />;
  if (sorted === 'desc') return <ArrowDown aria-hidden="true" className="size-3.5" />;
  return <ArrowUpDown aria-hidden="true" className="size-3.5 opacity-50" />;
}

/** Clicks on a link or a button in a row do their own thing, rather than open the row. */
function isOnControl(event: MouseEvent<HTMLElement>) {
  return event.target instanceof Element && event.target.closest('a, button') !== null;
}

type DataTableProps<T extends RowData> = {
  /** The table's name for screen readers, such as "Contacts". */
  label: string;
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  total: number;
  page: number;
  pageSize: number;
  sort: string;
  dir: SortDir;
  onSort: (sort: string, dir: SortDir) => void;
  onPage: (page: number) => void;
  onOpen: (row: T) => void;
  loading?: boolean;
  /** The search in use, for the message when nothing matches it. */
  search?: string;
  onClearSearch?: () => void;
  /** What the rows are, in lower case: "contacts". */
  noun: string;
  /** Shown in place of the rows when there are none and no search is in use. */
  empty: ReactNode;
};

/**
 * One page of a table the server searches, sorts and pages. Clicking a heading
 * sorts by it, ascending first; clicking a row, or pressing Enter on it, opens it.
 */
export function DataTable<T extends RowData>({
  label,
  columns,
  rows,
  getRowId,
  total,
  page,
  pageSize,
  sort,
  dir,
  onSort,
  onPage,
  onOpen,
  loading,
  search,
  onClearSearch,
  noun,
  empty,
}: DataTableProps<T>) {
  const sorting = useMemo(() => [{ id: sort, desc: dir === 'desc' }], [sort, dir]);
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId,
    manualSorting: true,
    enableSortingRemoval: false,
    state: { sorting },
    onSortingChange: () => {},
  });
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="overflow-x-auto rounded-panel bg-panel px-2 pt-2 pb-2">
        <table className="w-full border-collapse text-sm" aria-busy={loading || undefined}>
          <caption className="sr-only">{label}</caption>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta;
                  const sortable = header.column.getCanSort();
                  const sorted = sortable && header.column.id === sort ? dir : null;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sortable ? (sorted ? ARIA_SORT[sorted] : 'none') : undefined}
                      style={meta?.width ? { width: meta.width } : undefined}
                      className={cn(
                        'px-3 pt-2 pb-2.5 text-[13px] font-medium whitespace-nowrap text-muted',
                        meta?.align === 'right' ? 'text-right' : 'text-left',
                      )}
                    >
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          onClick={() => onSort(header.column.id, sorted === 'asc' ? 'desc' : 'asc')}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-md hover:text-ink',
                            sorted && 'text-ink',
                            meta?.align === 'right' && 'flex-row-reverse',
                          )}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon sorted={sorted} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  {loading ? (
                    <p className="px-3 py-10 text-center text-muted">Loading...</p>
                  ) : search ? (
                    <div className="px-3 py-10 text-center">
                      <p className="text-ink">
                        No {noun} match &ldquo;{search}&rdquo;.
                      </p>
                      <Button variant="secondary" size="sm" className="mt-3" onClick={onClearSearch}>
                        Clear search
                      </Button>
                    </div>
                  ) : (
                    empty
                  )}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  tabIndex={0}
                  onClick={(event) => {
                    if (!isOnControl(event)) onOpen(row.original);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.target === event.currentTarget) onOpen(row.original);
                  }}
                  className="cursor-pointer even:bg-soft hover:bg-sea-tint/60 focus-visible:-outline-offset-2"
                >
                  {row.getAllCells().map((cell, i) => {
                    const meta = cell.column.columnDef.meta;
                    return (
                      <td
                        key={cell.id}
                        className={cn(
                          'h-11 px-3 py-1.5',
                          meta?.align === 'right' && 'num text-right',
                          i === 0 && 'rounded-l-[10px]',
                          i === row.getAllCells().length - 1 && 'rounded-r-[10px]',
                          meta?.className,
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {total > 0 ? (
        <nav aria-label={`${label} pages`} className="mt-3 flex items-center justify-between px-1">
          <p className="num text-[13px] text-muted" aria-live="polite">
            {pageRange(page, pageSize, total)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="bg-panel"
              disabled={page <= 1}
              onClick={() => onPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="bg-panel"
              disabled={page >= pages}
              onClick={() => onPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

/** Edit and Delete as icon buttons at the end of a row, named for screen readers. */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-1">{children}</div>;
}
