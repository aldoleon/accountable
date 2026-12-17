import type { Locator, Page } from '@playwright/test';
import { api, apiSend, expect, startFromSampleData, tableRows, test } from './support/fixtures';

type Card = {
  id: number;
  name: string;
  stage: string;
  value: number;
  probability: number;
  late: boolean;
  days_late: number;
};
type Column = { stage: string; cards: Card[]; count: number; value: number; expected: number };
type Board = { columns: Column[]; totals: { open_value: number; expected: number; open_deals: number; late: number } };
type Dashboard = { revenue: { this_month: number } };

const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    Math.round(n),
  );
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

startFromSampleData();

const getBoard = () => api<Board>('/api/pipeline');
const columnOf = (board: Board, stage: string) => board.columns.find((c) => c.stage === stage)!;

/** A stage's column on the board, by the stage's name. */
const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
/** A card, by its deal's name: the card's accessible name starts with it. */
const card = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${escape(name)}, `) });
/** The names of the cards drawn in a column, top to bottom. */
const cardNames = (col: Locator) => col.getByRole('heading', { level: 3 });
/** One of the figures beside the title. */
const figure = (page: Page, label: string) =>
  page.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]');

/** Drags with the mouse, in small steps, as a person would. `y` is a share of the target's height. */
async function drag(page: Page, from: Locator, to: Locator, y = 0.25) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 12, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * y, { steps: 20 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

/** Waits until every move has reached the server. */
async function settled(id: number, stage: string) {
  await expect
    .poll(async () => (await getBoard()).columns.find((c) => c.cards.some((x) => x.id === id))?.stage)
    .toBe(stage);
}

test('drag a card to another stage with the mouse', async ({ page }) => {
  const deal = columnOf(await getBoard(), 'new').cards[0];
  await page.goto('/pipeline');
  const qualified = column(page, 'Qualified');
  await drag(page, card(page, deal.name), qualified.getByRole('button', { name: /, / }).first());

  await expect(cardNames(qualified).first()).toHaveText(deal.name);
  await expect(card(page, deal.name)).toContainText('25%');
  await settled(deal.id, 'qualified');

  await page.goto('/deals?q=' + encodeURIComponent(deal.name));
  const row = tableRows(page, 'Deals').filter({ hasText: deal.name });
  await expect(row).toContainText('Qualified');
  await expect(row).toContainText('25%');
});

test('drag a card down its column, and the order holds after a reload', async ({ page }) => {
  const [first, second, third] = columnOf(await getBoard(), 'proposal').cards;
  await page.goto('/pipeline');
  const proposal = column(page, 'Proposal');
  await expect(cardNames(proposal).first()).toHaveText(first.name);
  await drag(page, card(page, first.name), card(page, second.name), 0.8);

  await expect(cardNames(proposal).nth(0)).toHaveText(second.name);
  await expect(cardNames(proposal).nth(1)).toHaveText(first.name);
  await expect
    .poll(async () =>
      columnOf(await getBoard(), 'proposal')
        .cards.slice(0, 3)
        .map((c) => c.id),
    )
    .toEqual([second.id, first.id, third.id]);

  await page.reload();
  await expect(cardNames(proposal).nth(0)).toHaveText(second.name);
  await expect(cardNames(proposal).nth(1)).toHaveText(first.name);
  await expect(cardNames(proposal).nth(2)).toHaveText(third.name);
});

test('move a card with the keyboard, and Escape puts it back', async ({ page }) => {
  const board = await getBoard();
  const deal = columnOf(board, 'negotiation').cards[0];
  const other = columnOf(board, 'negotiation').cards[1];
  await page.goto('/pipeline');

  // Space picks it up, an arrow moves it to the next stage, Space drops it.
  await card(page, deal.name).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await expect(column(page, 'Proposal').getByRole('heading', { level: 3, name: deal.name })).toBeVisible();
  await expect(card(page, deal.name)).toContainText('50%');
  await settled(deal.id, 'proposal');

  // Escape puts the card back where it was.
  await card(page, other.name).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await expect(column(page, 'Negotiation').getByRole('heading', { level: 3, name: other.name })).toBeVisible();
  await expect(column(page, 'Won').getByRole('heading', { level: 3, name: other.name })).toHaveCount(0);
  expect(columnOf(await getBoard(), 'negotiation').cards.some((c) => c.id === other.id)).toBe(true);
});

test('the totals change straight away, before the server answers', async ({ page }) => {
  const board = await getBoard();
  const deal = columnOf(board, 'new').cards[0];
  const won = columnOf(board, 'won');
  await page.goto('/pipeline');
  await expect(figure(page, 'Open pipeline')).toHaveText(money(board.totals.open_value));

  // Hold the move at the server's door until the screen has been checked.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/deals/*/move', async (route) => {
    await held;
    await route.continue();
  });

  await card(page, deal.name).hover();
  await page.getByRole('button', { name: `Move ${deal.name}` }).click();
  await page.getByRole('menuitem', { name: 'Won' }).click();

  await expect(figure(page, 'Open pipeline')).toHaveText(money(board.totals.open_value - deal.value));
  await expect(figure(page, 'Open deals')).toHaveText(String(board.totals.open_deals - 1));
  await expect(column(page, 'Won')).toContainText(money(won.value + deal.value));
  await expect(cardNames(column(page, 'Won')).first()).toHaveText(deal.name);

  release();
  await settled(deal.id, 'won');
  await page.unroute('**/api/deals/*/move');
});

test('the Move to menu moves a card to the top of another stage', async ({ page }) => {
  const deal = columnOf(await getBoard(), 'qualified').cards[1];
  await page.goto('/pipeline');
  await card(page, deal.name).hover();
  await page.getByRole('button', { name: `Move ${deal.name}` }).click();
  await page.getByRole('menuitem', { name: 'Lost' }).click();

  await expect(cardNames(column(page, 'Lost')).first()).toHaveText(deal.name);
  await settled(deal.id, 'lost');
  expect(columnOf(await getBoard(), 'lost').cards[0].id).toBe(deal.id);
});

test("a column's + starts a new deal at that stage", async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add a deal at Proposal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New deal' });
  await expect(dialog.getByRole('combobox', { name: /^Stage/ })).toHaveValue('proposal');
  await dialog.getByLabel('Name').fill('Mezzanine floor survey');
  await dialog.getByLabel('Value (USD)').fill('18,200');
  await dialog.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();
  await expect(cardNames(column(page, 'Proposal')).first()).toHaveText('Mezzanine floor survey');
  await expect(column(page, 'Proposal').getByRole('button', { name: /^Mezzanine floor survey, / })).toContainText(
    '$18,200',
  );
});

test('late cards show how many days late they are', async ({ page }) => {
  const late = (await getBoard()).columns.flatMap((c) => c.cards).find((c) => c.late)!;
  // To the top of its column, so it's on screen.
  await apiSend('POST', `/api/deals/${late.id}/move`, { stage: late.stage, after_id: null });
  await page.goto('/pipeline');
  await expect(card(page, late.name)).toContainText(`${late.days_late} day${late.days_late === 1 ? '' : 's'} late`);
});

test('the Won and Lost columns link to the deals table with that stage', async ({ page }) => {
  await page.goto('/pipeline');
  const lost = column(page, 'Lost');
  await expect(lost).toContainText('Closed in the last 90 days');
  await lost.getByRole('heading', { level: 3 }).first().hover();
  await page.mouse.wheel(0, 5000);
  await lost.getByRole('link', { name: 'All lost deals' }).click();
  await expect(page).toHaveURL(/\/deals\?stage=lost$/);
  await expect(page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Lost/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/pipeline');
  const won = column(page, 'Won');
  await won.getByRole('heading', { level: 3 }).first().hover();
  await page.mouse.wheel(0, 5000);
  await won.getByRole('link', { name: 'All won deals' }).click();
  await expect(page).toHaveURL(/\/deals\?stage=won$/);
});

test("dragging a deal to Won makes its main contact a customer and adds to this month's revenue", async ({ page }) => {
  type Detail = { id: number; name: string; value: number; contact_id: number | null; contact_status: string | null };
  const board = await getBoard();
  const before = await api<Dashboard>('/api/dashboard');
  let deal: Detail | undefined;
  for (const c of ['new', 'qualified', 'proposal', 'negotiation'].flatMap((s) =>
    columnOf(board, s).cards.slice(0, 3),
  )) {
    const detail = await api<Detail>(`/api/deals/${c.id}`);
    if (detail.contact_id && detail.contact_status !== 'customer') {
      deal = detail;
      break;
    }
  }
  expect(deal, 'an open deal near the top of its column whose main contact is not yet a customer').toBeDefined();

  await page.goto('/pipeline');
  const won = column(page, 'Won');
  await drag(page, card(page, deal!.name), won.getByRole('button', { name: /, / }).first());
  await expect(cardNames(won).first()).toHaveText(deal!.name);
  await settled(deal!.id, 'won');

  const contact = await api<{ status: string }>(`/api/contacts/${deal!.contact_id}`);
  expect(contact.status).toBe('customer');
  const after = await api<Dashboard>('/api/dashboard');
  expect(after.revenue.this_month).toBe(before.revenue.this_month + deal!.value);
});
