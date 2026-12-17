import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { StatusChip } from '@/components/Badges';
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
import { plural } from '@/lib/format';
import { STATUSES, type Status } from '@/lib/stages';
import { useContacts, type Contact } from './api';
import { ContactForm } from './ContactForm';

const helper = columnHelper<Contact>();

/** The New button follows the status filter: "New lead", "New customer". */
export const NEW_LABEL: Record<'' | Status, string> = {
  '': 'New contact',
  lead: 'New lead',
  qualified: 'New qualified contact',
  customer: 'New customer',
};

const FILTERS: { value: '' | Status; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'lead', label: 'Leads' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'customer', label: 'Customers' },
];

export function ContactsPage() {
  const table = useTableParams('status');
  const status = (STATUSES as readonly string[]).includes(table.filter) ? (table.filter as Status) : '';
  const navigate = useNavigate();
  const list = useContacts({ q: table.q, sort: table.sort, dir: table.dir, page: table.page, status });
  const [form, setForm] = useState<{ open: boolean; contact?: Contact }>({ open: false });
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
            <Link to={`/organizations/${row.original.organization_id}`} className="text-link hover:underline">
              {row.original.organization_name}
            </Link>
          ) : null,
      }),
      helper.accessor('job_title', { header: 'Job title', cell: (info) => info.getValue() ?? '' }),
      helper.accessor('email', { header: 'Email', cell: (info) => info.getValue() ?? '' }),
      helper.accessor('phone', {
        header: 'Phone',
        cell: (info) => <span className="whitespace-nowrap">{info.getValue() ?? ''}</span>,
      }),
      helper.accessor('status', { header: 'Status', cell: (info) => <StatusChip status={info.getValue()} /> }),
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
              onClick={() => setForm({ open: true, contact: row.original })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => setDeleting({ kind: 'contact', id: row.original.id, name: row.original.name })}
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
      {NEW_LABEL[status]}
    </Button>
  );
  const counts = list.data?.counts;

  return (
    <>
      <PageHeader title="Contacts" context={list.data ? plural(list.data.total, 'contact') : undefined} actions={add} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={table.q} onChange={table.setSearch} placeholder="Search contacts" />
        <FilterButtons
          label="Status"
          options={FILTERS.map((f) => ({ ...f, count: counts ? counts[f.value || 'all'] : undefined }))}
          value={status}
          onChange={table.setFilter}
        />
      </div>
      {list.isError && !list.data ? (
        <div className="panel">
          <ErrorState message={messageFor(list.error)} onRetry={() => void list.refetch()} />
        </div>
      ) : (
        <DataTable
          label="Contacts"
          noun="contacts"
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
          onOpen={(row) => navigate(`/contacts/${row.id}`)}
          loading={list.isPending}
          search={table.q}
          onClearSearch={() => table.setSearch('')}
          empty={
            status ? (
              <EmptyState
                title={`No ${FILTERS.find((f) => f.value === status)!.label.toLowerCase()} yet`}
                action={add}
              />
            ) : (
              <EmptyState title="No contacts yet" text="Add the people you talk to." action={add} />
            )
          }
        />
      )}
      <ContactForm
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        contact={form.contact}
        status={status || undefined}
      />
      <DeleteDialog target={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  );
}
