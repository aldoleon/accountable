import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { emptyTimeline, organization } from '@/test/samples';

function setup(answers: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({
    '/api/organizations/3': organization,
    '/api/organizations/3/timeline': emptyTimeline,
    '/api/organizations/3/delete-impact': { contacts: 1, deals: 1 },
    '/api/organizations/industries': ['Logistics', 'Retail'],
    '/api/organizations': { items: [], total: 0, page: 1, page_size: 50 },
    'PATCH /api/organizations/3': (_url: URL, init?: RequestInit) => ({
      ...organization,
      ...JSON.parse(String(init?.body)),
    }),
    'DELETE /api/organizations/3': undefined,
    ...answers,
  });
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes('/organizations/3');
  return { api, user: userEvent.setup() };
}

const fact = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;

describe('OrganizationPage', () => {
  it('shows its details, notes, contacts and deals', async () => {
    setup();

    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Supply' })).toBeInTheDocument();
    expect(within(fact('Website')).getByRole('link', { name: 'northwindsupply.com' })).toHaveAttribute(
      'href',
      'https://northwindsupply.com/',
    );
    expect(fact('Industry')).toHaveTextContent('Logistics');
    expect(fact('Open value')).toHaveTextContent('$48,000');
    expect(screen.getByRole('region', { name: 'Notes' })).toHaveTextContent('Orders every quarter.');

    const contacts = screen.getByRole('region', { name: /^Contacts/ });
    expect(within(contacts).getByRole('link', { name: 'Maria Chen' })).toHaveAttribute('href', '/contacts/7');
    expect(contacts).toHaveTextContent('Buyer');
    const deals = screen.getByRole('region', { name: /^Deals/ });
    expect(within(deals).getByRole('link', { name: 'Fleet tracking rollout' })).toHaveAttribute('href', '/deals/1');
  });

  it("shows its contacts' and deals' activities, with no form to log one here", async () => {
    setup();

    expect(await screen.findByText('Nothing logged yet')).toBeInTheDocument();
    expect(screen.getByText('Activities logged on its contacts and deals show here.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Description' })).not.toBeInTheDocument();
  });

  it('says when it has no website, notes, contacts or deals', async () => {
    setup({
      '/api/organizations/3': { ...organization, website: null, notes: null, contacts: [], deals: [] },
    });

    expect(await screen.findByText('No contacts yet')).toBeInTheDocument();
    expect(screen.getByText('No deals yet')).toBeInTheDocument();
    expect(fact('Website')).toHaveTextContent('None');
    expect(screen.queryByRole('region', { name: 'Notes' })).not.toBeInTheDocument();
  });

  it('edits the organization', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    const industry = within(dialog).getByLabelText(/^Industry/);
    await user.clear(industry);
    await user.type(industry, 'Retail');
    await user.click(within(dialog).getByRole('button', { name: 'Save organization' }));

    await waitFor(() =>
      expect(api.calls.find((call) => call.method === 'PATCH')?.body).toEqual({
        name: 'Northwind Supply',
        website: 'https://northwindsupply.com/',
        industry: 'Retail',
        notes: 'Orders every quarter.',
      }),
    );
  });

  it('deletes the organization, keeping its contacts and deals, then goes back to Organizations', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Northwind Supply?' });
    expect(
      await within(dialog).findByText('Its 1 contact and 1 deal stay in Accountable with no organization.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument();
  });

  it("says when the organization isn't there", async () => {
    setup({
      '/api/organizations/3': new Response(JSON.stringify({ detail: 'Organization not found' }), { status: 404 }),
    });

    expect(await screen.findByText('Organization not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute('href', '/organizations');
  });
});
