import { describe, expect, it } from 'vitest';
import type { Stage } from '@/lib/stages';
import { CARD_GAP, CARD_HEIGHT, gapTop, moveCard, withTotals, type Card } from './board';

const TODAY = '2026-12-11';

function card(id: number, stage: Stage, value: number, probability: number, close_date = '2027-01-15'): Card {
  const late = close_date < TODAY && !['won', 'lost'].includes(stage);
  return {
    id,
    name: `Deal ${id}`,
    organization_name: 'Northwind Supply',
    stage,
    value,
    probability,
    close_date,
    late,
    days_late: late ? 3 : 0,
  };
}

function makeBoard() {
  return withTotals([
    {
      stage: 'new',
      cards: [card(1, 'new', 10_000, 10), card(2, 'new', 20_000, 10), card(3, 'new', 5_000, 10, '2026-12-08')],
    },
    { stage: 'qualified', cards: [card(4, 'qualified', 40_000, 25)] },
    { stage: 'proposal', cards: [] },
    { stage: 'negotiation', cards: [card(5, 'negotiation', 8_000, 75)] },
    { stage: 'won', cards: [card(6, 'won', 30_000, 100, '2026-12-01')] },
    { stage: 'lost', cards: [] },
  ]);
}

const names = (board: ReturnType<typeof makeBoard>, stage: Stage) =>
  board.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id);

describe('withTotals', () => {
  it('works out each column and the open pipeline, leaving Won and Lost out of the board totals', () => {
    const board = makeBoard();
    const newColumn = board.columns[0];
    expect(newColumn).toMatchObject({ count: 3, value: 35_000, expected: 3_500 });
    expect(board.columns[4]).toMatchObject({ count: 1, value: 30_000, expected: 30_000 });
    expect(board.totals).toEqual({ open_value: 83_000, expected: 3_500 + 10_000 + 6_000, open_deals: 5, late: 1 });
  });
});

describe('moveCard', () => {
  it('moves a card to another column, applying the stage rules', () => {
    const result = moveCard(makeBoard(), 2, 'proposal', 0, TODAY)!;
    expect(names(result.board, 'new')).toEqual([1, 3]);
    expect(names(result.board, 'proposal')).toEqual([2]);
    expect(result.card).toMatchObject({ stage: 'proposal', probability: 50, close_date: '2027-01-15', late: false });
    expect(result.afterId).toBeNull();
  });

  it('puts the card below the one before it, and says which that is', () => {
    const result = moveCard(makeBoard(), 1, 'qualified', 1, TODAY)!;
    expect(names(result.board, 'qualified')).toEqual([4, 1]);
    expect(result.afterId).toBe(4);
  });

  it('moves a card down and up within its column', () => {
    const down = moveCard(makeBoard(), 1, 'new', 2, TODAY)!;
    expect(names(down.board, 'new')).toEqual([2, 3, 1]);
    expect(down.afterId).toBe(3);

    const up = moveCard(makeBoard(), 3, 'new', 0, TODAY)!;
    expect(names(up.board, 'new')).toEqual([3, 1, 2]);
    expect(up.afterId).toBeNull();
    expect(up.card.probability).toBe(10);
  });

  it("gives a deal moved to Won or Lost today's close date, and keeps it when it moves out again", () => {
    const won = moveCard(makeBoard(), 3, 'won', 0, TODAY)!;
    expect(won.card).toMatchObject({ stage: 'won', probability: 100, close_date: TODAY, late: false, days_late: 0 });

    const reopened = moveCard(makeBoard(), 6, 'negotiation', 0, TODAY)!;
    expect(reopened.card).toMatchObject({
      stage: 'negotiation',
      probability: 75,
      close_date: '2026-12-01',
      late: true,
      days_late: 10,
    });
  });

  it('works out the totals again after a move', () => {
    const result = moveCard(makeBoard(), 4, 'won', 0, TODAY)!;
    const qualified = result.board.columns.find((c) => c.stage === 'qualified')!;
    const won = result.board.columns.find((c) => c.stage === 'won')!;
    expect(qualified).toMatchObject({ count: 0, value: 0, expected: 0 });
    expect(won).toMatchObject({ count: 2, value: 70_000, expected: 70_000 });
    expect(result.board.totals).toEqual({ open_value: 43_000, expected: 3_500 + 6_000, open_deals: 4, late: 1 });

    const late = moveCard(makeBoard(), 3, 'lost', 0, TODAY)!;
    expect(late.board.totals.late).toBe(0);
  });

  it('leaves the board it was given as it was, so a failed move can put it back', () => {
    const board = makeBoard();
    const copy = structuredClone(board);
    const result = moveCard(board, 1, 'won', 0, TODAY)!;
    expect(result.board).not.toBe(board);
    expect(board).toEqual(copy);
  });

  it('ignores a card that is not on the board', () => {
    expect(moveCard(makeBoard(), 99, 'won', 0, TODAY)).toBeNull();
  });
});

describe('gapTop', () => {
  it('opens the gap below the cards before the drop place, leaving the dragged card out', () => {
    const cards = makeBoard().columns[0].cards;
    expect(gapTop(cards, 99, 0)).toBe(0);
    expect(gapTop(cards, 99, 2)).toBe(2 * (CARD_HEIGHT.open + CARD_GAP));
    // Dragging card 1 down below card 2: only card 2 is above the gap.
    expect(gapTop(cards, 1, 1)).toBe(CARD_HEIGHT.open + CARD_GAP);
  });
});
