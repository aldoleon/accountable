import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { TopBar } from './TopBar';

describe('TopBar', () => {
  it('marks the current section', () => {
    render(
      <MemoryRouter initialEntries={['/contacts']}>
        <TopBar />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Contacts' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'New deal' })).toBeInTheDocument();
  });

  it('has the mode toggle alongside the sections and New deal', () => {
    render(
      <MemoryRouter>
        <TopBar />
      </MemoryRouter>,
    );
    const bar = screen.getByRole('banner');
    expect(within(bar).getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'New deal' })).toBeInTheDocument();
  });
});
