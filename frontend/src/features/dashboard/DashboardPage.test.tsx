import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, renderWithApp } from '@/test/render';
import type { Dashboard } from './api';
import { DashboardPage } from './DashboardPage';

const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m, i) => ({
  month: `2026-${m}`,
  revenue: [48_000, 57_000, 40_000, 80_000, 66_000, 90_000, 72_000, 100_000, 97_000, 119_000, 121_600, 64_250][i],
  won: [2, 3, 2, 4, 3, 4, 3, 4, 4, 5, 5, 3][i],
}));

const sample: Dashboard = {
  today: '2026-12-11',
  revenue: { this_month: 64_250, this_month_deals: 3, last_month: 121_600, last_month_name: 'November' },
  months,
  win_rate: { rate: 73.68, won: 42, lost: 15 },
  open_pipeline: { value: 1_022_900, deals: 35, late: 5, expected: 445_525 },
  by_stage: [
    { stage: 'new', value: 186_000, deals: 10 },
    { stage: 'qualified', value: 242_500, deals: 9 },
    { stage: 'proposal', value: 318_000, deals: 9 },
    { stage: 'negotiation', value: 276_400, deals: 7 },
  ],
  funnel: [
    { stage: 'new', value: 2_168_400, deals: 84, share: null },
    { stage: 'qualified', value: 1_918_900, deals: 71, share: 88.2 },
    { stage: 'proposal', value: 1_602_400, deals: 59, share: 83.5 },
    { stage: 'negotiation', value: 1_206_400, deals: 47, share: 75.3 },
    { stage: 'won', value: 812_000, deals: 36, share: 67.3 },
  ],
  follow_ups: {
    overdue: [
      {
        id: 11,
        type: 'call',
        description: 'Ask about the budget for the spring order',
        follow_up_date: '2026-11-27',
        happened_at: '2026-11-20T15:00:00Z',
        group: 'overdue',
        record: { kind: 'contact', id: 4, name: 'Sofia Alvarez' },
      },
    ],
    upcoming: [
      {
        id: 12,
        type: 'note',
        description: 'Confirm pricing for all 12 stores',
        follow_up_date: '2026-12-11',
        happened_at: '2026-12-02T15:00:00Z',
        group: 'today',
        record: { kind: 'deal', id: 9, name: 'POS terminals, 12 stores' },
      },
      {
        id: 13,
        type: 'email',
        description: 'Send the contract for signature',
        follow_up_date: '2026-12-14',
        happened_at: '2026-12-03T15:00:00Z',
        group: 'week',
        record: { kind: 'deal', id: 5, name: 'Network refresh' },
      },
    ],
  },
  recent_activity: [
    {
      id: 20,
      type: 'stage_change',
      description: null,
      from_stage: 'proposal',
      to_stage: 'negotiation',
      happened_at: '2026-12-11T10:00:00Z',
      record: { kind: 'deal', id: 5, name: 'Network refresh' },
    },
  ],
};

function setup(data: Dashboard = sample) {
  const api = fakeApi({
    '/api/dashboard': data,
    'PATCH /api/activities/*': (url: URL) => ({ id: Number(url.pathname.split('/').pop()), done: true }),
  });
  vi.stubGlobal('fetch', api.fetch);
  renderWithApp(<DashboardPage />);
  return { api, user: userEvent.setup() };
}

describe('DashboardPage', () => {
  it('shows the three main figures and the open pipeline by stage', async () => {
    setup();
    const figures = await screen.findByRole('region', { name: 'Main figures' });
    expect(screen.getByText('Friday, December 11, 2026')).toBeInTheDocument();
    expect(within(figures).getByText('$64,250')).toBeInTheDocument();
    expect(within(figures).getByText('3 deals so far. November: $121,600')).toBeInTheDocument();
    expect(within(figures).getByText('$1,022,900')).toBeInTheDocument();
    expect(within(figures).getByText('5 late')).toBeInTheDocument();
    expect(within(figures).getByText('$445,525')).toBeInTheDocument();
    expect(
      within(figures).getByRole('img', {
        name: 'Open pipeline by stage: New $186,000, Qualified $242,500, Proposal $318,000, Negotiation $276,400',
      }),
    ).toBeInTheDocument();
  });

  it('groups the follow-ups, with how many are overdue and due soon', async () => {
    setup();
    const followUps = await screen.findByRole('region', { name: 'Follow-ups' });
    expect(within(followUps).getByText('Overdue', { selector: 'span' }).previousElementSibling).toHaveTextContent('1');
    expect(within(followUps).getByText('Due in the next 7 days').previousElementSibling).toHaveTextContent('2');
    expect(
      within(screen.getByRole('list', { name: 'Overdue follow-ups' })).getByText(
        'Ask about the budget for the spring order',
      ),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Today follow-ups' })).getByText('Today')).toBeInTheDocument();
    const week = screen.getByRole('list', { name: 'Next 7 days follow-ups' });
    expect(within(week).getByText('Send the contract for signature')).toBeInTheDocument();
    expect(within(week).getByText('Dec 14')).toBeInTheDocument();
    expect(within(week).getByRole('link', { name: 'Network refresh' })).toHaveAttribute('href', '/deals/5');
  });

  it('marks a follow-up done straight away', async () => {
    const { api, user } = setup();
    const box = await screen.findByRole('checkbox', { name: 'Done: Send the contract for signature' });
    await user.click(box);
    expect(box).toBeChecked();
    expect(api.calls.find((c) => c.method === 'PATCH')).toMatchObject({ body: { done: true } });
    expect(api.calls.find((c) => c.method === 'PATCH')!.url.pathname).toBe('/api/activities/13');
  });

  it('says when nothing is due in the next 7 days', async () => {
    setup({ ...sample, follow_ups: { overdue: [], upcoming: [] } });
    expect(await screen.findByText('Nothing due in the next 7 days.')).toBeInTheDocument();
  });

  it('gives each chart a text summary and a table of its figures', async () => {
    setup();
    const revenue = await screen.findByRole('region', { name: 'Revenue won by month' });
    expect(
      within(revenue).getByText(
        'Revenue won by month, last 12 months. Highest: November, $121,600. December so far: $64,250.',
      ),
    ).toBeInTheDocument();
    const revenueTable = within(revenue).getByRole('table', { name: 'Revenue won by month' });
    expect(within(revenueTable).getAllByRole('row')).toHaveLength(13);
    expect(within(revenueTable).getByRole('row', { name: 'October $119,000 5' })).toBeInTheDocument();

    const won = screen.getByRole('region', { name: 'Deals won by month' });
    expect(
      within(won).getByText(
        'Deals won by month, last 12 months: 42 won and 15 lost, a win rate of 74%. December so far: 3.',
      ),
    ).toBeInTheDocument();
    expect(within(won).getByRole('table', { name: 'Deals won by month' })).toBeInTheDocument();
  });

  it('shows the funnel with the share that reached each stage', async () => {
    setup();
    const funnel = await screen.findByRole('region', { name: 'Sales funnel' });
    expect(within(funnel).getByText('88% reached Qualified')).toBeInTheDocument();
    expect(
      within(funnel).getByRole('listitem', { name: 'Won: $812,000, 36 deals, 67% of the stage before' }),
    ).toBeInTheDocument();
  });

  it('lists recent activity, stage changes included', async () => {
    setup();
    const recent = await screen.findByRole('region', { name: 'Recent activity' });
    expect(within(recent).getByText('Moved from Proposal to Negotiation')).toBeInTheDocument();
  });
});
