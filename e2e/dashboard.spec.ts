import { api, apiSend, expect, startFromSampleData, test } from './support/fixtures';

type Dashboard = {
  revenue: { this_month: number; this_month_deals: number; last_month: number; last_month_name: string };
  win_rate: { rate: number | null; won: number; lost: number };
  open_pipeline: { value: number; deals: number; late: number; expected: number };
  funnel: { stage: string; value: number; deals: number }[];
  follow_ups: { overdue: unknown[]; upcoming: unknown[] };
  recent_activity: unknown[];
};
type Board = { columns: { stage: string; cards: { id: number; name: string; value: number }[] }[] };

const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    Math.round(n),
  );

function daysFromToday(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

startFromSampleData();

test('the figures on screen match the API', async ({ page }) => {
  const d = await api<Dashboard>('/api/dashboard');
  await page.goto('/');

  const main = page.getByRole('region', { name: 'Main figures' });
  await expect(main).toContainText(money(d.revenue.this_month));
  await expect(main).toContainText(`so far. ${d.revenue.last_month_name}: ${money(d.revenue.last_month)}`);
  await expect(main).toContainText(money(d.open_pipeline.value));
  await expect(main).toContainText(`${d.open_pipeline.deals} open deals, ${d.open_pipeline.late} late`);
  await expect(main).toContainText(money(d.open_pipeline.expected));

  const won = page.getByRole('region', { name: 'Deals won by month' });
  await expect(won).toContainText(`${Math.round(d.win_rate.rate!)}%Win rate`);
  await expect(won).toContainText(`${d.win_rate.won}Won`);
  await expect(won).toContainText(`${d.win_rate.lost}Lost`);

  const funnel = page.getByRole('region', { name: 'Sales funnel' });
  for (const step of d.funnel) await expect(funnel).toContainText(`${money(step.value)}${step.deals} deals`);

  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  await expect(followUps.getByRole('listitem')).toHaveCount(d.follow_ups.overdue.length + d.follow_ups.upcoming.length);
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(
    d.recent_activity.length,
  );
});

test('marking a deal won raises revenue won this month', async ({ page }) => {
  const before = await api<Dashboard>('/api/dashboard');
  const deal = (await api<Board>('/api/pipeline')).columns.find((c) => c.stage === 'negotiation')!.cards[0];

  await page.goto('/pipeline');
  await page
    .getByRole('button', { name: new RegExp(`^${deal.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, `) })
    .hover();
  await page.getByRole('button', { name: `Move ${deal.name}` }).click();
  await page.getByRole('menuitem', { name: 'Won' }).click();
  await expect
    .poll(async () => (await api<Dashboard>('/api/dashboard')).revenue.this_month)
    .toBe(before.revenue.this_month + deal.value);

  await page.getByRole('link', { name: 'Dashboard' }).click();
  const main = page.getByRole('region', { name: 'Main figures' });
  await expect(main).toContainText(money(before.revenue.this_month + deal.value));
  await expect(main).toContainText(`${before.revenue.this_month_deals + 1} deals so far`);
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toContainText(
    `Moved from Negotiation to Won${deal.name}`,
  );
});

test('a new follow-up appears in its group, and marking it done takes it off', async ({ page }) => {
  const contact = (await api<{ items: { id: number; name: string }[] }>('/api/contacts?page_size=1')).items[0];
  await apiSend('POST', '/api/activities', {
    type: 'call',
    description: 'Call about the spare parts order',
    contact_id: contact.id,
    follow_up_date: daysFromToday(3),
  });
  const upcoming = (await api<Dashboard>('/api/dashboard')).follow_ups.upcoming.length;

  await page.goto('/');
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  const week = page.getByRole('list', { name: 'Next 7 days follow-ups' });
  const item = week.getByRole('listitem').filter({ hasText: 'Call about the spare parts order' });
  await expect(item).toContainText(contact.name);
  await expect(followUps.getByText('Due in the next 7 days').locator('xpath=preceding-sibling::b')).toHaveText(
    String(upcoming),
  );

  await page.getByRole('checkbox', { name: 'Done: Call about the spare parts order' }).click();
  await expect(followUps.getByText('Call about the spare parts order')).toHaveCount(0);
  await expect(followUps.getByText('Due in the next 7 days').locator('xpath=preceding-sibling::b')).toHaveText(
    String(upcoming - 1),
  );
});
