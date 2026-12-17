import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { deal, emptyTimeline, organization, timeline } from '@/test/samples';
import type { Deal } from './api';

const fleet: Deal = { ...deal };
const crane: Deal = {
  ...deal,
  id: 2,
  name: 'Crane hire, spring',
  stage: 'won',
  probability: 100,
  expected: 20_000,
  value: 20_000,
  late: false,
  days_late: 0,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
};

const listOf = (items: Deal[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 50,
  counts: { all: 36, open: 30, won: 5, lost: 1 },
});

function setup(route = '/deals', answers: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({
    '/api/deals': listOf([fleet, crane]),
    '/api/deals/1': deal,
    '/api/deals/1/timeline': timeline,
    '/api/organizations/3': organization,
    '/api/organizations/3/timeline': emptyTimeline,
    ...answers,
  });
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes(route);
  return { api, user: userEvent.setup() };
}

const rowOf = async (name: string) => (await screen.findByText(name)).closest('tr')!;

describe('DealsPage', () => {
  it('lists the deals with their stage, figures and close date', async () => {
    setup();

    const row = await rowOf('Fleet tracking rollout');
    expect(row).toHaveTextContent('Northwind Supply');
    expect(row).toHaveTextContent('Maria Chen');
    expect(row).toHaveTextContent('Proposal');
    expect(row).toHaveTextContent('$48,000');
    expect(row).toHaveTextContent('15 days late');
    expect(await rowOf('Crane hire, spring')).toHaveTextContent('Won');
  });

  it('filters by stage, with the count of each', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Won 5' }));

    expect(screen.getByRole('button', { name: 'Won 5' })).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.at(-1)?.url.searchParams.get('stage')).toBe('won');
  });

  it('opens a deal from its row', async () => {
    const { user } = setup();
    await user.click(await screen.findByText('Fleet tracking rollout'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();
  });

  it("follows a link in a row to its own record, not the row's", async () => {
    const { user } = setup();
    const row = await rowOf('Fleet tracking rollout');
    await user.click(within(row).getByRole('link', { name: 'Northwind Supply' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Supply' })).toBeInTheDocument();
  });

  it("edits and deletes from a row's buttons", async () => {
    const { user } = setup('/deals', { '/api/deals/2/delete-impact': { activities: 0, stage_changes: 0 } });

    await user.click(await screen.findByRole('button', { name: 'Edit Crane hire, spring' }));
    const form = await screen.findByRole('dialog', { name: 'Edit deal' });
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('Crane hire, spring');
    await user.click(within(form).getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'Delete Crane hire, spring' }));
    const ask = await screen.findByRole('alertdialog', { name: 'Delete Crane hire, spring?' });
    expect(await within(ask).findByText('No activities are logged on this deal.')).toBeInTheDocument();
  });

  it('says when a stage has no deals', async () => {
    setup('/deals?stage=lost', { '/api/deals': listOf([]) });
    expect(await screen.findByText('No lost deals')).toBeInTheDocument();
  });

  it('invites you to add the first deal', async () => {
    setup('/deals', { '/api/deals': listOf([]) });
    expect(await screen.findByText('No deals yet')).toBeInTheDocument();
  });
});
