import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { deal, timeline } from '@/test/samples';

function setup(answers: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({
    '/api/deals/1': deal,
    '/api/deals/1/timeline': timeline,
    '/api/deals/1/delete-impact': { activities: 2, stage_changes: 1 },
    '/api/deals': { items: [], total: 0, page: 1, page_size: 50, counts: { all: 0, open: 0, won: 0, lost: 0 } },
    'DELETE /api/deals/1': undefined,
    ...answers,
  });
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes('/deals/1');
  return { api, user: userEvent.setup() };
}

/** What the header says for one of the deal's facts. */
const fact = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;

describe('DealPage', () => {
  it("shows the deal's stage, figures, close date and people", async () => {
    setup();

    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();
    expect(fact('Stage')).toHaveTextContent('Proposal');
    expect(fact('Value')).toHaveTextContent('$48,000');
    expect(fact('Probability')).toHaveTextContent('50%');
    expect(fact('Expected revenue')).toHaveTextContent('$24,000');
    expect(fact('Close date')).toHaveTextContent('Dec 1, 2026');
    expect(fact('Close date')).toHaveTextContent('15 days late');
    expect(within(fact('Organization')).getByRole('link', { name: 'Northwind Supply' })).toHaveAttribute(
      'href',
      '/organizations/3',
    );
    expect(within(fact('Main contact')).getByRole('link', { name: 'Maria Chen' })).toHaveAttribute(
      'href',
      '/contacts/7',
    );
    expect(fact('Main contact')).toHaveTextContent('Customer');
  });

  it('says None for a deal with no organization or contact', async () => {
    setup({
      '/api/deals/1': {
        ...deal,
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
        contact_status: null,
        late: false,
        days_late: 0,
      },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();
    expect(fact('Organization')).toHaveTextContent('None');
    expect(fact('Main contact')).toHaveTextContent('None');
    expect(fact('Close date')).not.toHaveTextContent('late');
  });

  it('opens the deal in the form to edit it', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Fleet tracking rollout');
  });

  it('deletes the deal with its activities, then goes back to Deals', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Fleet tracking rollout?' });
    expect(
      await within(dialog).findByText('The 2 activities logged on this deal are deleted, including its stage change.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument();
    await waitFor(() => expect(api.calls.some((call) => call.method === 'DELETE')).toBe(true));
  });

  it("says when the deal can't load, and tries again", async () => {
    let broken = true;
    const { user } = setup({
      '/api/deals/1': () =>
        broken
          ? new Response(JSON.stringify({ detail: 'The database is busy' }), {
              status: 500,
              headers: { 'content-type': 'application/json' },
            })
          : deal,
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy');
    broken = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();
  });
});
