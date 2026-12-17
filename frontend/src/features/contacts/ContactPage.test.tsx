import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { callEntry, contact, timeline } from '@/test/samples';

const json = (init?: RequestInit) => JSON.parse(String(init?.body));

function setup(answers: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({
    '/api/contacts/7': contact,
    '/api/contacts/7/timeline': timeline,
    '/api/contacts/7/delete-impact': { deals: 1, activities: 2 },
    '/api/contacts': {
      items: [],
      total: 0,
      page: 1,
      page_size: 50,
      counts: { all: 0, lead: 0, qualified: 0, customer: 0 },
    },
    'POST /api/activities': (_url: URL, init?: RequestInit) => ({ ...callEntry, id: 30, ...json(init) }),
    'PATCH /api/activities/21': (_url: URL, init?: RequestInit) => ({ ...callEntry, ...json(init) }),
    'DELETE /api/activities/21': undefined,
    'PATCH /api/contacts/7': (_url: URL, init?: RequestInit) => ({ ...contact, ...json(init) }),
    'DELETE /api/contacts/7': undefined,
    ...answers,
  });
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes('/contacts/7');
  return { api, user: userEvent.setup() };
}

const sent = (api: ReturnType<typeof fakeApi>, method: string) => api.calls.filter((call) => call.method === method);

describe('ContactPage', () => {
  it("shows the contact's details, deals and timeline", async () => {
    setup();

    expect(await screen.findByRole('heading', { level: 1, name: 'Maria Chen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'maria@northwind.com' })).toHaveAttribute(
      'href',
      'mailto:maria@northwind.com',
    );
    expect(screen.getByRole('link', { name: 'Northwind Supply' })).toHaveAttribute('href', '/organizations/3');
    const deals = screen.getByRole('region', { name: /^Deals/ });
    expect(within(deals).getByRole('link', { name: 'Fleet tracking rollout' })).toHaveAttribute('href', '/deals/1');

    const entries = within(await screen.findByRole('list', { name: 'Timeline, newest first' })).getAllByRole(
      'listitem',
    );
    expect(entries).toHaveLength(2);
    // The call was logged on one of her deals, so it names the deal.
    expect(entries[0]).toHaveTextContent('Talked through the rollout dates');
    expect(within(entries[0]).getByRole('link', { name: 'Fleet tracking rollout' })).toBeInTheDocument();
    expect(entries[1]).toHaveTextContent('Moved from Qualified to Proposal');
  });

  it('logs a call with Ctrl+Enter once it has a description', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Log activity' }));
    const description = screen.getByRole('textbox', { name: 'Description' });
    expect(description).toHaveFocus();

    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(screen.getByText('Enter a description')).toBeInTheDocument();
    expect(sent(api, 'POST')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Call', pressed: false }));
    await user.type(description, 'Asked about the spring order');
    fireEvent.change(screen.getByLabelText('Follow-up date'), { target: { value: '2026-12-24' } });
    await user.keyboard('{Control>}{Enter}{/Control}');

    await waitFor(() => expect(sent(api, 'POST')).toHaveLength(1));
    expect(sent(api, 'POST')[0].body).toEqual({
      type: 'call',
      description: 'Asked about the spring order',
      follow_up_date: '2026-12-24',
      contact_id: 7,
    });
    await waitFor(() => expect(description).toHaveValue(''));
  });

  it('marks a follow-up done', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Done' }));
    await waitFor(() => expect(sent(api, 'PATCH')[0]?.body).toEqual({ done: true }));
  });

  it('edits an activity from its menu, keeping its time', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit or delete this call' }));
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit call' });
    const description = within(dialog).getByLabelText(/^Description/);
    await user.clear(description);
    await user.type(description, 'Agreed the rollout dates');
    await user.click(within(dialog).getByRole('button', { name: 'Save call' }));

    await waitFor(() => expect(sent(api, 'PATCH')).toHaveLength(1));
    expect(sent(api, 'PATCH')[0].body).toEqual({
      type: 'call',
      description: 'Agreed the rollout dates',
      follow_up_date: '2026-12-20',
    });
  });

  it('deletes an activity from its menu', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit or delete this call' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this call?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete call' }));
    await waitFor(() => expect(sent(api, 'DELETE')[0]?.url.pathname).toBe('/api/activities/21'));
  });

  it('shows older entries, 50 at a time', async () => {
    const older = { ...callEntry, id: 5, description: 'First call about the fleet' };
    const { api, user } = setup({
      '/api/contacts/7/timeline': (url: URL) =>
        url.searchParams.get('before')
          ? { items: [older], next_cursor: null }
          : { ...timeline, next_cursor: '2026-12-01T09:00:00+00:00_20' },
    });

    await user.click(await screen.findByRole('button', { name: 'Show older' }));

    expect(await screen.findByText('First call about the fleet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show older' })).not.toBeInTheDocument();
    expect(api.calls.at(-1)?.url.searchParams.get('before')).toBe('2026-12-01T09:00:00+00:00_20');
  });

  it('edits the contact', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    const name = within(dialog).getByLabelText(/^Name/);
    expect(name).toHaveValue('Maria Chen');
    await user.clear(name);
    await user.type(name, 'Maria Chen-Ortiz');
    await user.click(within(dialog).getByRole('button', { name: 'Save contact' }));

    await waitFor(() => expect(sent(api, 'PATCH')[0]?.body).toMatchObject({ name: 'Maria Chen-Ortiz' }));
  });

  it('deletes the contact, saying what happens to the linked records, then goes back to Contacts', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Maria Chen?' });
    expect(
      await within(dialog).findByText(
        'The 1 deal where Maria Chen is the main contact stays, with no main contact. ' +
          'The 2 activities logged on Maria Chen are deleted.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete contact' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Contacts' })).toBeInTheDocument();
    expect(sent(api, 'DELETE')[0].url.pathname).toBe('/api/contacts/7');
  });

  it("says when the contact isn't there", async () => {
    setup({ '/api/contacts/7': new Response(JSON.stringify({ detail: 'Contact not found' }), { status: 404 }) });

    expect(await screen.findByText('Contact not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute('href', '/contacts');
  });
});
