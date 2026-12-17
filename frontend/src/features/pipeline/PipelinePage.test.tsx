import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOpen, STAGES } from '@/lib/stages';
import { fakeApi } from '@/test/render';
import { renderRoutes } from '@/test/renderRoutes';
import { deal, emptyTimeline } from '@/test/samples';
import type { Board, Card } from './board';

const fleet: Card = {
  id: 1,
  name: 'Fleet tracking rollout',
  organization_name: 'Northwind Supply',
  stage: 'new',
  value: 48_000,
  probability: 10,
  close_date: '2027-01-15',
  late: false,
  days_late: 0,
};
const terminals: Card = {
  id: 2,
  name: 'POS terminals, 12 stores',
  organization_name: null,
  stage: 'qualified',
  value: 120_000,
  probability: 25,
  close_date: '2026-12-01',
  late: true,
  days_late: 15,
};
const crane: Card = {
  id: 3,
  name: 'Crane hire, spring',
  organization_name: 'Harbor Works',
  stage: 'won',
  value: 20_000,
  probability: 100,
  close_date: '2026-11-20',
  late: false,
  days_late: 0,
};

const total = (cards: Card[], amount: (card: Card) => number) => cards.reduce((sum, card) => sum + amount(card), 0);

/** A board holding these cards, with the totals the API works out. */
function boardOf(cards: Card[]): Board {
  const columns = STAGES.map((stage) => {
    const inStage = cards.filter((card) => card.stage === stage);
    return {
      stage,
      cards: inStage,
      count: inStage.length,
      value: total(inStage, (card) => card.value),
      expected: total(inStage, (card) => (card.value * card.probability) / 100),
    };
  });
  const open = cards.filter((card) => isOpen(card.stage));
  return {
    columns,
    totals: {
      open_value: total(open, (card) => card.value),
      expected: total(open, (card) => (card.value * card.probability) / 100),
      open_deals: open.length,
      late: open.filter((card) => card.late).length,
    },
  };
}

/** jsdom lays nothing out, so each column's list is told it has room for its cards. */
class RoomyResizeObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {
    this.callback([{ contentRect: { height: 900 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

function setup(answers: Parameters<typeof fakeApi>[0]) {
  vi.stubGlobal('ResizeObserver', RoomyResizeObserver);
  const api = fakeApi(answers);
  vi.stubGlobal('fetch', api.fetch);
  renderRoutes('/pipeline');
  return { api, user: userEvent.setup() };
}

const column = (stage: string) => screen.getByRole('region', { name: stage });
const fleetCard = () => screen.findByRole('button', { name: /^Fleet tracking rollout,/ });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PipelinePage', () => {
  it('shows each stage with its totals and its cards', async () => {
    setup({ '/api/pipeline': boardOf([fleet, terminals, crane]) });

    expect(await fleetCard()).toHaveAccessibleName(
      'Fleet tracking rollout, Northwind Supply, $48,000, 10% likely, closes Jan 15, 2027',
    );
    for (const stage of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
      expect(column(stage)).toBeInTheDocument();
    }
    expect(screen.getByText('$168,000')).toBeInTheDocument();
    expect(within(column('New')).getByRole('img', { name: '29% of the open pipeline' })).toBeInTheDocument();
    expect(
      within(column('Qualified')).getByRole('button', {
        name: 'POS terminals, 12 stores, $120,000, 25% likely, closes Dec 1, 2026, 15 days late',
      }),
    ).toBeInTheDocument();
    expect(
      within(column('Won')).getByRole('button', {
        name: 'Crane hire, spring, Harbor Works, $20,000, won Nov 20, 2026',
      }),
    ).toBeInTheDocument();
    expect(within(column('Won')).getByRole('link', { name: 'All won deals' })).toHaveAttribute(
      'href',
      '/deals?stage=won',
    );
  });

  it('opens the deal from its card, with a click or Enter', async () => {
    const { user } = setup({
      '/api/pipeline': boardOf([fleet]),
      '/api/deals/1': deal,
      '/api/deals/1/timeline': emptyTimeline,
    });

    await user.click(await fleetCard());
    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Pipeline' }));
    (await fleetCard()).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet tracking rollout' })).toBeInTheDocument();
  });

  it('moves a card to the top of another stage with the Move to menu', async () => {
    let board = boardOf([fleet, terminals]);
    const { api, user } = setup({
      '/api/pipeline': () => board,
      'POST /api/deals/1/move': () => {
        board = boardOf([{ ...fleet, stage: 'proposal', probability: 50 }, terminals]);
        return { ...fleet, stage: 'proposal', probability: 50 };
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Move Fleet tracking rollout' }));
    await user.click(screen.getByRole('menuitem', { name: 'Proposal' }));

    expect(await within(column('Proposal')).findByRole('button', { name: /^Fleet tracking rollout,/ })).toBeVisible();
    expect(within(column('New')).queryByRole('button', { name: /^Fleet tracking rollout,/ })).not.toBeInTheDocument();
    expect(api.calls.find((call) => call.method === 'POST')?.body).toEqual({ stage: 'proposal', after_id: null });
  });

  it('puts the card back and says why when a move fails', async () => {
    const error = vi.spyOn(toast, 'error');
    const { user } = setup({
      '/api/pipeline': boardOf([fleet]),
      'POST /api/deals/1/move': () =>
        new Response(JSON.stringify({ detail: 'Deal not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }),
    });

    await user.click(await screen.findByRole('button', { name: 'Move Fleet tracking rollout' }));
    await user.click(screen.getByRole('menuitem', { name: 'Won' }));

    await waitFor(() => expect(error).toHaveBeenCalledWith("Couldn't move Fleet tracking rollout. Deal not found"));
    expect(within(column('New')).getByRole('button', { name: /^Fleet tracking rollout,/ })).toBeInTheDocument();
  });

  it("starts a new deal at a column's stage from its +", async () => {
    const { user } = setup({ '/api/pipeline': boardOf([fleet]) });

    await user.click(await screen.findByRole('button', { name: 'Add a deal at Negotiation' }));

    const dialog = await screen.findByRole('dialog', { name: 'New deal' });
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue('negotiation');
  });

  it("says when the board can't load, and tries again", async () => {
    let broken = true;
    const { user } = setup({
      '/api/pipeline': () =>
        broken
          ? new Response(JSON.stringify({ detail: 'The database is busy' }), {
              status: 500,
              headers: { 'content-type': 'application/json' },
            })
          : boardOf([fleet]),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy');
    broken = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await fleetCard()).toBeInTheDocument();
  });
});
