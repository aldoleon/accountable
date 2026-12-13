import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, renderWithApp } from '@/test/render';
import { ContactsPage } from './ContactsPage';

const page = {
  items: [
    {
      id: 1,
      name: 'Maria Chen',
      email: 'maria@northwind.com',
      phone: null,
      job_title: 'Buyer',
      organization_id: 3,
      organization_name: 'Northwind Supply',
      status: 'customer',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
    },
  ],
  total: 1,
  page: 1,
  page_size: 50,
  counts: { all: 68, lead: 28, qualified: 15, customer: 25 },
};

function setup(route: string) {
  const api = fakeApi({
    '/api/contacts': page,
    'POST /api/contacts': (_url: URL, init?: RequestInit) => ({ id: 2, ...JSON.parse(String(init?.body)) }),
  });
  vi.stubGlobal('fetch', api.fetch);
  renderWithApp(<ContactsPage />, { route });
  return { api, user: userEvent.setup() };
}

describe('ContactsPage', () => {
  it('names the New button after the status filter, with the counts', async () => {
    const { user } = setup('/contacts');
    expect(await screen.findByRole('button', { name: 'New contact' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Customers 25' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Leads 28' }));
    expect(screen.getByRole('button', { name: 'Leads 28' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'New lead' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Customers 25' }));
    expect(screen.getByRole('button', { name: 'New customer' })).toBeInTheDocument();
  });

  it('starts a new contact with the filtered status', async () => {
    const { user, api } = setup('/contacts?status=customer');
    await user.click(await screen.findByRole('button', { name: 'New customer' }));
    expect(screen.getByRole('dialog', { name: 'New contact' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /^Status/ })).toHaveValue('customer');

    await user.type(screen.getByLabelText(/^Name/), 'Ana Silva');
    await user.click(screen.getByRole('button', { name: 'Save contact' }));
    await waitFor(() => expect(api.calls.some((c) => c.method === 'POST')).toBe(true));
    expect(api.calls.find((c) => c.method === 'POST')?.body).toMatchObject({ name: 'Ana Silva', status: 'customer' });
    // The list asked for only customers.
    expect(api.calls[0].url.searchParams.get('status')).toBe('customer');
  });

  it('starts a new contact as a lead with no filter', async () => {
    const { user } = setup('/contacts');
    await user.click(await screen.findByRole('button', { name: 'New contact' }));
    expect(screen.getByRole('combobox', { name: /^Status/ })).toHaveValue('lead');
  });
});
