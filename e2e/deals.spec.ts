import { api, apiSend, expect, startFromSampleData, tableRows, test, todayIso } from './support/fixtures';

type Page<T> = { items: T[]; total: number; counts: Record<string, number> };
type Deal = { id: number; name: string; stage: string; value: number; late: boolean; days_late: number };

startFromSampleData();

test('add, find, sort, edit and delete a deal', async ({ page }) => {
  await page.goto('/deals');
  await expect(page.getByText('90 deals')).toBeVisible();

  // Add: the stage fills in its probability
  await page.getByRole('button', { name: 'New deal' }).last().click();
  const dialog = page.getByRole('dialog', { name: 'New deal' });
  await dialog.getByLabel('Name').fill('Harbor crane telemetry');
  await dialog.getByLabel('Value (USD)').fill('64,500');
  await dialog.getByRole('combobox', { name: /^Stage/ }).selectOption('proposal');
  await expect(dialog.getByLabel(/^Probability/)).toHaveValue('50');
  await expect(dialog.getByText("Set to Proposal's usual 50%")).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Main contact' }).click();
  await page.getByRole('combobox', { name: 'Search contacts' }).fill('a');
  const firstContact = page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option').nth(1);
  const contactName = (await firstContact.locator('span').first().textContent())!;
  await firstContact.click();
  await expect(dialog.getByRole('combobox', { name: 'Main contact' })).toHaveText(contactName);
  await dialog.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();
  await expect(page.getByText('91 deals')).toBeVisible();

  // Find it, by its name and by its main contact's name
  const search = page.getByRole('searchbox', { name: 'Search deals' });
  const rows = tableRows(page, 'Deals');
  await search.fill('crane telemetry');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Proposal');
  await expect(rows.first()).toContainText('$64,500');
  await expect(rows.first()).toContainText('50%');
  await expect(rows.first()).toContainText('$32,250');
  await search.fill(contactName);
  await expect(rows.filter({ hasText: 'Harbor crane telemetry' })).toHaveCount(1);

  // Sort by value, highest first on the second click
  await search.fill('');
  const value = page.getByRole('columnheader', { name: 'Value' });
  await value.getByRole('button').click();
  await value.getByRole('button').click();
  await expect(value).toHaveAttribute('aria-sort', 'descending');
  const top = await api<Page<Deal>>('/api/deals?sort=value&dir=desc');
  await expect(rows.first()).toContainText(top.items[0].name);

  // Edit: moving to Won sets 100% and today's close date
  await search.fill('crane telemetry');
  await page.getByRole('button', { name: 'Edit Harbor crane telemetry' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit deal' });
  await edit.getByRole('combobox', { name: /^Stage/ }).selectOption('won');
  await expect(edit.getByLabel(/^Probability/)).toHaveValue('100');
  await expect(edit.getByLabel(/^Close date/)).toHaveValue(todayIso());
  await edit.getByRole('button', { name: 'Save deal' }).click();
  await expect(edit).toBeHidden();
  await expect(rows.first()).toContainText('Won');
  await expect(rows.first()).toContainText('100%');
  await page.reload();
  await expect(rows.first()).toContainText('Won');

  // The main contact became a customer.
  await page.goto('/contacts?q=' + encodeURIComponent(contactName));
  await expect(tableRows(page, 'Contacts').filter({ hasText: contactName }).first()).toContainText('Customer');

  // Delete: its stage changes go with it. The search is "crane telemetry", not
  // "crane", because the sample data has a "Crane hire, spring" deal.
  await page.goto('/deals?q=' + encodeURIComponent('crane telemetry'));
  await page.getByRole('button', { name: 'Delete Harbor crane telemetry' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Harbor crane telemetry?' });
  await expect(confirm).toContainText('The 1 activity logged on this deal is deleted, including its stage change.');
  await confirm.getByRole('button', { name: 'Delete deal' }).click();
  await expect(page.getByText('Deal deleted')).toBeVisible();
  await expect(page.getByText('No deals match “crane telemetry”.')).toBeVisible();
});

test('the stage filter is part of the address', async ({ page }) => {
  const all = await api<Page<Deal>>('/api/deals');
  await page.goto('/deals?stage=won');
  const filter = page.getByRole('group', { name: 'Stage' });
  await expect(filter.getByRole('button', { name: `Won ${all.counts.won}` })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(`${all.counts.won} deals`)).toBeVisible();
  const stages = tableRows(page, 'Deals').locator('td:nth-child(4)');
  await expect(stages.first()).toHaveText('Won');
  expect(new Set(await stages.allTextContents())).toEqual(new Set(['Won']));

  await filter.getByRole('button', { name: `Lost ${all.counts.lost}` }).click();
  await expect(page).toHaveURL(/stage=lost/);
  await expect(stages.first()).toHaveText('Lost');

  await filter.getByRole('button', { name: `Open ${all.counts.open}` }).click();
  await expect(page.getByText(`${all.counts.open} deals`)).toBeVisible();
  expect(new Set(await stages.allTextContents())).toEqual(new Set(['New', 'Qualified', 'Proposal', 'Negotiation']));
});

test('late deals show a Late tag in the table and on their page', async ({ page }) => {
  const open = await api<Page<Deal>>('/api/deals?stage=open&page_size=100');
  const late = open.items.filter((d) => d.late);
  expect(late.length).toBeGreaterThan(0);
  const deal = late[0];
  const tag = `${deal.days_late} ${deal.days_late === 1 ? 'day' : 'days'} late`;

  await page.goto('/deals?q=' + encodeURIComponent(deal.name));
  await expect(tableRows(page, 'Deals').filter({ hasText: deal.name }).first()).toContainText(tag);
  await tableRows(page, 'Deals').filter({ hasText: deal.name }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible();
  await expect(page.getByText(tag)).toBeVisible();
});

test('a deal page links to its organization and main contact', async ({ page }) => {
  const org = await apiSend<{ id: number }>('POST', '/api/organizations', { name: 'Quarry Lane Stone' });
  const contact = await apiSend<{ id: number }>('POST', '/api/contacts', {
    name: 'Omar Quarry',
    organization_id: org.id,
  });
  const deal = await apiSend<{ id: number }>('POST', '/api/deals', {
    name: 'Saw blades',
    value: 7000,
    organization_id: org.id,
    contact_id: contact.id,
  });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('link', { name: 'Omar Quarry' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Omar Quarry' })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'Quarry Lane Stone' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Quarry Lane Stone' })).toBeVisible();
  await page.getByRole('link', { name: 'Saw blades' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Saw blades' })).toBeVisible();
});

test.describe('a deal that is gone', () => {
  // The browser notes the API's 404 in the console.
  test.use({ allowedConsoleErrors: [/the server responded with a status of 404/] });

  test('says so, with a way back', async ({ page }) => {
    await page.goto('/deals/999999');
    await expect(page.getByText('Deal not found')).toBeVisible();
    await page.getByRole('link', { name: 'Back to deals' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
  });
});
