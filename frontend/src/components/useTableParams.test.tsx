import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderWithApp } from '@/test/render';
import { useTableParams } from './useTableParams';

/** Sorts and clears the search in one click, as a sort does when a typed search lands at the same moment. */
function SortAndClear() {
  const table = useTableParams();
  const location = useLocation();
  return (
    <>
      <button
        type="button"
        onClick={() => {
          table.setSort('value', 'desc');
          table.setSearch('');
        }}
      >
        Sort and clear
      </button>
      <output>{location.search}</output>
    </>
  );
}

describe('useTableParams', () => {
  it('keeps both of two changes made before the page renders again', async () => {
    renderWithApp(<SortAndClear />, { route: '/deals?q=crane&sort=value' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sort and clear' }));

    expect(screen.getByRole('status')).toHaveTextContent(/^\?sort=value&dir=desc$/);
  });
});
