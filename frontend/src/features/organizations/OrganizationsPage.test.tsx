import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { emptyTimeline, organization } from '@/test/samples';
import type { Organization } from './api';

const northwind: Organization = {
  id: 3,
  name: 'Northwind Supply',
  website: 'https://northwindsupply.com/',
  industry: 'Logistics',
  notes: null,
  contact_count: 4,
  open_deal_count: 2,
  open_value: 168_000,
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};
const bluegate: Organization = { ...northwind, id: 4, name: 'Bluegate Freight', website: null, industry: null };

const listOf = (items: Organization[]) => ({ items, total: items.length, page: 1, page_size: 50 });
const json = (init?: RequestInit) => JSON.parse(String(init?.body));

function setup(answers: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({
    '/api/organizations': listOf([northwind, bluegate]),
    '/api/organizations/industries': ['Logistics'],
    '/api/organizations/3': organization,
    '/api/organizations/3/timeline': emptyTimeline,
    'POST /api/organizations': (_url: URL, init?: RequestInit) => ({ ...organization, id: 9, ...json(init) }),
    'PATCH /api/organizations/3': (_url: URL, init?: RequestInit) => ({ ...organization, ...json(init) }),
    ...answers,
  });
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes('/organizations');
  return { api, user: userEvent.setup() };
}

const sent = (api: ReturnType<typeof fakeApi>, method: string) => api.calls.filter((call) => call.method === method);

describe('OrganizationsPage', () => {
  it('lists the organizations with their website, counts and open value', async () => {
    setup();

    const row = (await screen.findByText('Northwind Supply')).closest('tr')!;
    expect(within(row).getByRole('link', { name: 'northwindsupply.com' })).toHaveAttribute(
      'href',
      'https://northwindsupply.com/',
    );
    expect(row).toHaveTextContent('Logistics');
    expect(row).toHaveTextContent('$168,000');
    expect(screen.getByText('2 organizations')).toBeInTheDocument();
  });

  it('opens an organization from its row', async () => {
    const { user } = setup();
    await user.click(await screen.findByText('Northwind Supply'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Supply' })).toBeInTheDocument();
  });

  it('adds an organization, asking for a name first', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'New organization' });

    await user.click(within(dialog).getByRole('button', { name: 'Save organization' }));
    expect(await within(dialog).findByText('Enter a name')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Name/), 'Harbor Works');
    await user.type(within(dialog).getByLabelText(/^Website/), 'harborworks.com');
    await user.click(within(dialog).getByRole('button', { name: 'Save organization' }));

    await waitFor(() => expect(sent(api, 'POST')).toHaveLength(1));
    expect(sent(api, 'POST')[0].body).toEqual({
      name: 'Harbor Works',
      website: 'harborworks.com',
      industry: null,
      notes: null,
    });
  });

  it("shows the server's message under the field it's about", async () => {
    const { user } = setup({
      'POST /api/organizations': new Response(
        JSON.stringify({ errors: { website: 'Enter a website like northwindsupply.com' } }),
        { status: 422, headers: { 'content-type': 'application/json' } },
      ),
    });
    await user.click(await screen.findByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'New organization' });

    await user.type(within(dialog).getByLabelText(/^Name/), 'Harbor Works');
    await user.type(within(dialog).getByLabelText(/^Website/), 'harbor works');
    await user.click(within(dialog).getByRole('button', { name: 'Save organization' }));

    expect(await within(dialog).findByText('Enter a website like northwindsupply.com')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Website/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('edits an organization from its row, without opening it', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Northwind Supply' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Northwind Supply');
    await user.click(within(dialog).getByRole('button', { name: 'Save organization' }));

    await waitFor(() => expect(sent(api, 'PATCH')).toHaveLength(1));
    expect(screen.getByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument();
  });

  it('asks before deleting an organization from its row', async () => {
    const { user } = setup({ '/api/organizations/4/delete-impact': { contacts: 0, deals: 0 } });
    await user.click(await screen.findByRole('button', { name: 'Delete Bluegate Freight' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Bluegate Freight?' });
    expect(await within(dialog).findByText('It has no contacts or deals.')).toBeInTheDocument();
  });

  it('searches as you type', async () => {
    const { api, user } = setup();
    await user.type(await screen.findByRole('searchbox', { name: 'Search organizations' }), 'north');
    await waitFor(() => expect(api.calls.at(-1)?.url.searchParams.get('q')).toBe('north'));
  });

  it('invites you to add the first organization', async () => {
    setup({ '/api/organizations': listOf([]) });
    expect(await screen.findByText('No organizations yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New organization' })).toHaveLength(2);
  });
});
