import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { LateTag, StageLabel } from '@/components/Badges';
import { columnHelper, DataTable, RowActions } from '@/components/DataTable';
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog';
import { EmptyState, ErrorState } from '@/components/EmptyState';
import { FilterButtons } from '@/components/FilterButtons';
import { PageHeader } from '@/components/PageHeader';
import { SearchBox } from '@/components/SearchBox';
import { Button } from '@/components/ui/button';
import { usePageClamp } from '@/components/usePageClamp';
import { useTableParams } from '@/components/useTableParams';
import { messageFor } from '@/lib/api';
import { longDate, money, percent, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDeals, type Deal, type StageFilter } from './api';
import { DealForm } from './DealForm';

const helper = columnHelper<Deal>();

const FILTERS: { value: StageFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];

/** A link in a table cell to another record. The row doesn't open when it's clicked. */
function CellLink({ to, children }: { to: string; children: string | null }) {
  return (
    <Link to={to} className="text-link hover:underline">
      {children}
    </Link>
  );
}

export function DealsPage() {
  const table = useTableParams('stage');
  const stage = (['open', 'won', 'lost'] as const).find((s) => s === table.filter) ?? '';
  const navigate = useNavigate();
  const list = useDeals({ q: table.q, sort: table.sort, dir: table.dir, page: table.page, stage });
  const [form, setForm] = useState<{ open: boolean; deal?: Deal }>({ open: false });
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  usePageClamp(list.data, table.page, table.setPage);

  const columns = useMemo(
    () => [
      helper.accessor('name', {
        header: 'Name',
        cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
      }),
      helper.accessor('organization_name', {
        id: 'organization',
        header: 'Organization',
        cell: ({ row }) =>
          row.original.organization_id ? (
            <CellLink to={`/organizations/${row.original.organization_id}`}>{row.original.organization_name}</CellLink>
          ) : null,
      }),
      helper.accessor('contact_name', {
        id: 'contact',
        header: 'Main contact',
        cell: ({ row }) =>
          row.original.contact_id ? (
            <CellLink to={`/contacts/${row.original.contact_id}`}>{row.original.contact_name}</CellLink>
          ) : null,
      }),
      helper.accessor('stage', { header: 'Stage', cell: (info) => <StageLabel stage={info.getValue()} /> }),
      helper.accessor('value', { header: 'Value', meta: { align: 'right' }, cell: (info) => money(info.getValue()) }),
      helper.accessor('probability', {
        header: 'Probability',
        meta: { align: 'right' },
        cell: (info) => percent(info.getValue()),
      }),
      helper.accessor('expected', {
        header: 'Expected',
        meta: { align: 'right' },
        cell: (info) => money(info.getValue()),
      }),
      helper.accessor('close_date', {
        header: 'Close date',
        meta: { width: '230px' },
        cell: ({ row }) => (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className={cn('num', row.original.late && 'text-raspberry-text')}>
              {longDate(row.original.close_date)}
            </span>
            {row.original.late ? <LateTag days={row.original.days_late} /> : null}
          </span>
        ),
      }),
      helper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        meta: { width: '88px' },
        cell: ({ row }) => (
          <RowActions>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => setForm({ open: true, deal: row.original })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => setDeleting({ kind: 'deal', id: row.original.id, name: row.original.name })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </RowActions>
        ),
      }),
    ],
    [],
  );

  const add = (
    <Button onClick={() => setForm({ open: true })}>
      <Plus aria-hidden="true" />
      New deal
    </Button>
  );
  const counts = list.data?.counts;

  return (
    <>
      <PageHeader title="Deals" context={list.data ? plural(list.data.total, 'deal') : undefined} actions={add} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={table.q} onChange={table.setSearch} placeholder="Search deals" />
        <FilterButtons
          label="Stage"
          options={FILTERS.map((f) => ({ ...f, count: counts ? counts[f.value || 'all'] : undefined }))}
          value={stage}
          onChange={table.setFilter}
        />
      </div>
      {list.isError && !list.data ? (
        <div className="panel">
          <ErrorState message={messageFor(list.error)} onRetry={() => void list.refetch()} />
        </div>
      ) : (
        <DataTable
          label="Deals"
          noun="deals"
          columns={columns}
          rows={list.data?.items ?? []}
          getRowId={(row) => String(row.id)}
          total={list.data?.total ?? 0}
          page={table.page}
          pageSize={list.data?.page_size ?? 50}
          sort={table.sort}
          dir={table.dir}
          onSort={table.setSort}
          onPage={table.setPage}
          onOpen={(row) => navigate(`/deals/${row.id}`)}
          loading={list.isPending}
          search={table.q}
          onClearSearch={() => table.setSearch('')}
          empty={
            stage ? (
              <EmptyState title={`No ${stage} deals`} />
            ) : (
              <EmptyState title="No deals yet" text="Add the sales you're working on." action={add} />
            )
          }
        />
      )}
      <DealForm open={form.open} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} deal={form.deal} />
      <DeleteDialog target={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  );
}
