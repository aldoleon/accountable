import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { columnHelper, DataTable, RowActions } from '@/components/DataTable';
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog';
import { EmptyState, ErrorState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { SearchBox } from '@/components/SearchBox';
import { Button } from '@/components/ui/button';
import { usePageClamp } from '@/components/usePageClamp';
import { useTableParams } from '@/components/useTableParams';
import { messageFor } from '@/lib/api';
import { count, money, plural } from '@/lib/format';
import { useOrganizations, type Organization } from './api';
import { OrganizationForm } from './OrganizationForm';

const helper = columnHelper<Organization>();

/** A website without its https:// and trailing slash, for showing. */
export function siteName(url: string) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export function OrganizationsPage() {
  const table = useTableParams();
  const navigate = useNavigate();
  const list = useOrganizations({ q: table.q, sort: table.sort, dir: table.dir, page: table.page });
  const [form, setForm] = useState<{ open: boolean; organization?: Organization }>({ open: false });
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  usePageClamp(list.data, table.page, table.setPage);

  const columns = useMemo(
    () => [
      helper.accessor('name', {
        header: 'Name',
        cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
      }),
      helper.accessor('industry', { header: 'Industry', cell: (info) => info.getValue() ?? '' }),
      helper.accessor('website', {
        header: 'Website',
        cell: (info) => {
          const url = info.getValue();
          return url ? (
            <a href={url} target="_blank" rel="noreferrer" className="text-link hover:underline">
              {siteName(url)}
            </a>
          ) : null;
        },
      }),
      helper.accessor('contact_count', {
        header: 'Contacts',
        meta: { align: 'right' },
        cell: (info) => count(info.getValue()),
      }),
      helper.accessor('open_deal_count', {
        header: 'Open deals',
        meta: { align: 'right' },
        cell: (info) => count(info.getValue()),
      }),
      helper.accessor('open_value', {
        header: 'Open value',
        meta: { align: 'right' },
        cell: (info) => money(info.getValue()),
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
              onClick={() => setForm({ open: true, organization: row.original })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => setDeleting({ kind: 'organization', id: row.original.id, name: row.original.name })}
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
      New organization
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Organizations"
        context={list.data ? plural(list.data.total, 'organization') : undefined}
        actions={add}
      />
      <div className="mb-4 flex items-center gap-3">
        <SearchBox value={table.q} onChange={table.setSearch} placeholder="Search organizations" />
      </div>
      {list.isError && !list.data ? (
        <div className="panel">
          <ErrorState message={messageFor(list.error)} onRetry={() => void list.refetch()} />
        </div>
      ) : (
        <DataTable
          label="Organizations"
          noun="organizations"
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
          onOpen={(row) => navigate(`/organizations/${row.id}`)}
          loading={list.isPending}
          search={table.q}
          onClearSearch={() => table.setSearch('')}
          empty={<EmptyState title="No organizations yet" text="Add the companies you sell to." action={add} />}
        />
      )}
      <OrganizationForm
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        organization={form.organization}
      />
      <DeleteDialog target={deleting} open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  );
}
