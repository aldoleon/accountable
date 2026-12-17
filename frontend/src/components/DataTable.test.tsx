import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { columnHelper, DataTable, type SortDir } from './DataTable';

type Row = { id: number; name: string; value: number };
const helper = columnHelper<Row>();
const columns = [
  helper.accessor('name', { header: 'Name' }),
  helper.accessor('value', { header: 'Value', meta: { align: 'right' } }),
  helper.display({ id: 'actions', header: () => <span className="sr-only">Actions</span>, cell: () => null }),
];
const rows: Row[] = [
  { id: 1, name: 'Northwind Supply', value: 10 },
  { id: 2, name: 'Bluegate Freight', value: 20 },
];

function Harness({
  total = 3214,
  page: startPage = 1,
  onOpen = () => {},
  search = '',
  onClearSearch = () => {},
  data = rows,
}: {
  total?: number;
  page?: number;
  onOpen?: (row: Row) => void;
  search?: string;
  onClearSearch?: () => void;
  data?: Row[];
}) {
  const [sort, setSort] = useState('name');
  const [dir, setDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(startPage);
  return (
    <DataTable
      label="Organizations"
      noun="organizations"
      columns={columns}
      rows={data}
      getRowId={(row) => String(row.id)}
      total={total}
      page={page}
      pageSize={50}
      sort={sort}
      dir={dir}
      onSort={(s, d) => {
        setSort(s);
        setDir(d);
      }}
      onPage={setPage}
      onOpen={onOpen}
      search={search}
      onClearSearch={onClearSearch}
      empty={<p>No organizations yet</p>}
    />
  );
}

describe('DataTable', () => {
  it('sorts ascending on the first click of a heading, then descending, with aria-sort', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const name = screen.getByRole('columnheader', { name: /Name/ });
    const value = screen.getByRole('columnheader', { name: /Value/ });
    expect(name).toHaveAttribute('aria-sort', 'ascending');
    expect(value).toHaveAttribute('aria-sort', 'none');

    await user.click(within(value).getByRole('button'));
    expect(value).toHaveAttribute('aria-sort', 'ascending');
    expect(name).toHaveAttribute('aria-sort', 'none');

    await user.click(within(value).getByRole('button'));
    expect(value).toHaveAttribute('aria-sort', 'descending');

    await user.click(within(value).getByRole('button'));
    expect(value).toHaveAttribute('aria-sort', 'ascending');
    // A column that can't be sorted says nothing about sorting.
    expect(screen.getByRole('columnheader', { name: 'Actions' })).not.toHaveAttribute('aria-sort');
  });

  it('opens a row on Enter and on a click', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    const row = screen.getByRole('row', { name: /Bluegate Freight/ });
    row.focus();
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenLastCalledWith(rows[1]);
    await user.click(screen.getByText('Northwind Supply'));
    expect(onOpen).toHaveBeenLastCalledWith(rows[0]);
  });

  it('shows the page range, with Previous and Next', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText('1–50 of 3,214')).toBeInTheDocument();
    const previous = screen.getByRole('button', { name: 'Previous' });
    const next = screen.getByRole('button', { name: 'Next' });
    expect(previous).toBeDisabled();
    await user.click(next);
    expect(screen.getByText('51–100 of 3,214')).toBeInTheDocument();
    expect(previous).toBeEnabled();
    await user.click(previous);
    expect(screen.getByText('1–50 of 3,214')).toBeInTheDocument();
  });

  it('disables Next on the last page', () => {
    render(<Harness page={65} />);
    expect(screen.getByText('3,201–3,214 of 3,214')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('says when nothing matches, with a button to clear the search', async () => {
    const user = userEvent.setup();
    const onClearSearch = vi.fn();
    render(<Harness total={0} data={[]} search="zzz" onClearSearch={onClearSearch} />);
    expect(screen.getByText(/No organizations match/)).toHaveTextContent('No organizations match “zzz”.');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onClearSearch).toHaveBeenCalled();
    expect(screen.queryByText(/of 0/)).not.toBeInTheDocument();
  });

  it('shows its empty state when there are no records at all', () => {
    render(<Harness total={0} data={[]} />);
    expect(screen.getByText('No organizations yet')).toBeInTheDocument();
  });
});
