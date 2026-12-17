/**
 * The pipeline board without React: moving a card and working out the totals again,
 * so the board changes straight away while the server saves the move.
 * Every function returns a new board and leaves the one it was given alone, so a
 * failed move can put the old board back as it was.
 */
import { differenceInCalendarDays } from 'date-fns';
import { toDate } from '@/lib/format';
import { isOpen, usualProbability, type Stage } from '@/lib/stages';

export type Card = {
  id: number;
  name: string;
  organization_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
  late: boolean;
  days_late: number;
};

export type Column = { stage: Stage; cards: Card[]; count: number; value: number; expected: number };

export type Totals = { open_value: number; expected: number; open_deals: number; late: number };

/** As `GET /api/pipeline` returns it. */
export type Board = { columns: Column[]; totals: Totals };

/** A card's height on the board, from its data alone: open or closed, and late or not. */
export const CARD_HEIGHT = { open: 109, late: 139, closed: 66 } as const;
/** The space between cards. */
export const CARD_GAP = 8;

export function cardHeight(card: Card) {
  if (!isOpen(card.stage)) return CARD_HEIGHT.closed;
  return card.late ? CARD_HEIGHT.late : CARD_HEIGHT.open;
}

/** A column's figures and the board's, worked out again from the cards. */
export function withTotals(columns: { stage: Stage; cards: Card[] }[]): Board {
  const full = columns.map(({ stage, cards }) => ({
    stage,
    cards,
    count: cards.length,
    value: cards.reduce((sum, c) => sum + c.value, 0),
    expected: cards.reduce((sum, c) => sum + (c.value * c.probability) / 100, 0),
  }));
  const open = full.filter((c) => isOpen(c.stage));
  return {
    columns: full,
    totals: {
      open_value: open.reduce((sum, c) => sum + c.value, 0),
      expected: open.reduce((sum, c) => sum + c.expected, 0),
      open_deals: open.reduce((sum, c) => sum + c.count, 0),
      late: open.reduce((sum, c) => sum + c.cards.filter((card) => card.late).length, 0),
    },
  };
}

/**
 * A card as it will be after moving to `stage`, by the rules in spec 1.3: the stage's
 * usual probability, and today's close date for Won or Lost. The server applies the same rules.
 */
export function changeStage(card: Card, stage: Stage, today: string): Card {
  if (card.stage === stage) return card;
  const closeDate = stage === 'won' || stage === 'lost' ? today : card.close_date;
  const daysLate = isOpen(stage) ? Math.max(0, differenceInCalendarDays(toDate(today), toDate(closeDate))) : 0;
  return {
    ...card,
    stage,
    probability: usualProbability(stage),
    close_date: closeDate,
    late: daysLate > 0,
    days_late: daysLate,
  };
}

export function findCard(board: Board, id: number) {
  for (const column of board.columns) {
    const index = column.cards.findIndex((c) => c.id === id);
    if (index >= 0) return { card: column.cards[index], stage: column.stage, index };
  }
  return null;
}

/**
 * Moves a card to `stage`, at `index` in that column once the card has left its old place,
 * as the drag and drop library counts it. Returns the new board and the card it now sits
 * below (`afterId`, null at the top), which is what the server's move needs.
 */
export function moveCard(board: Board, id: number, stage: Stage, index: number, today: string) {
  const found = findCard(board, id);
  if (!found) return null;
  const moved = changeStage(found.card, stage, today);
  const columns = board.columns.map((column) => ({
    stage: column.stage,
    cards: column.cards.filter((c) => c.id !== id),
  }));
  const target = columns.find((c) => c.stage === stage)!;
  const place = Math.max(0, Math.min(index, target.cards.length));
  target.cards.splice(place, 0, moved);
  return { board: withTotals(columns), afterId: place === 0 ? null : target.cards[place - 1].id, card: moved };
}

/** Where the Sea Green gap opens in a column while a card is dragged over it. */
export function gapTop(cards: Card[], draggedId: number, index: number) {
  return cards
    .filter((c) => c.id !== draggedId)
    .slice(0, index)
    .reduce((top, c) => top + cardHeight(c) + CARD_GAP, 0);
}
