import { api, apiSend, expect, startFromSampleData, tableRows, test } from './support/fixtures';

type Page<T> = { items: T[]; total: number };
type Organization = { id: number; name: string; contact_count: number; open_deal_count: number; open_value: number };

startFromSampleData();

test('add, find, sort, edit and delete an organization', async ({ page }) => {
  await page.goto('/organizations');
  await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();
  await expect(page.getByText('24 organizations')).toBeVisible();

  // Add
  const add = page.getByRole('button', { name: 'New organization' });
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'New organization' });
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await dialog.getByLabel('Name').fill('Zephyr Test Works');
  await dialog.getByLabel('Website').fill('zephyrtest.com');
  await dialog.getByLabel('Industry').fill('Manufacturing');
  await dialog.getByRole('button', { name: 'Save organization' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Organization saved')).toBeVisible();
  await expect(add).toBeFocused();
  await expect(page.getByText('25 organizations')).toBeVisible();

  // Find it by searching, ignoring case
  const search = page.getByRole('searchbox', { name: 'Search organizations' });
  await search.fill('ZEPHYR');
  await expect(page).toHaveURL(/q=ZEPHYR/);
  const rows = tableRows(page, 'Organizations');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Zephyr Test Works');
  await expect(rows.first()).toContainText('zephyrtest.com');
  await expect(rows.first().getByRole('link', { name: 'zephyrtest.com' })).toHaveAttribute(
    'href',
    'https://zephyrtest.com',
  );

  // Nothing matches
  await search.fill('no such organization');
  await expect(page.getByText('No organizations match “no such organization”.')).toBeVisible();
  await page.getByRole('table', { name: 'Organizations' }).getByRole('button', { name: 'Clear search' }).click();
  await expect(rows).toHaveCount(25);

  // Sort by a column: ascending first, then descending
  const openValue = page.getByRole('columnheader', { name: 'Open value' });
  await openValue.getByRole('button').click();
  await expect(openValue).toHaveAttribute('aria-sort', 'ascending');
  await openValue.getByRole('button').click();
  await expect(openValue).toHaveAttribute('aria-sort', 'descending');
  const top = await api<Page<Organization>>('/api/organizations?sort=open_value&dir=desc');
  await expect(rows.first()).toContainText(top.items[0].name);
  await expect(page).toHaveURL(/sort=open_value&dir=desc/);

  // Edit
  await search.fill('zephyr');
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit Zephyr Test Works' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit organization' });
  await expect(edit.getByLabel('Name')).toHaveValue('Zephyr Test Works');
  await edit.getByLabel('Name').fill('Zephyr Test Works East');
  await edit.getByRole('button', { name: 'Save organization' }).click();
  await expect(edit).toBeHidden();
  await expect(rows.first()).toContainText('Zephyr Test Works East');

  // Still there after a reload, with the search kept in the address
  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue('zephyr');
  await expect(rows.first()).toContainText('Zephyr Test Works East');

  // Delete
  await page.getByRole('button', { name: 'Delete Zephyr Test Works East' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Zephyr Test Works East?' });
  await expect(confirm).toContainText('It has no contacts or deals.');
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByText('Organization deleted')).toBeVisible();
  await expect(page.getByText('No organizations match “zephyr”.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No organizations match “zephyr”.')).toBeVisible();
});

test('the delete dialog says what happens to the contacts and deals', async ({ page }) => {
  const list = await api<Page<Organization>>('/api/organizations?q=Kessler');
  const kessler = list.items[0];
  const impact = await api<{ contacts: number; deals: number }>(`/api/organizations/${kessler.id}/delete-impact`);
  expect(impact.contacts).toBeGreaterThan(1);
  expect(impact.deals).toBeGreaterThan(1);

  await page.goto('/organizations?q=Kessler');
  await page.getByRole('button', { name: 'Delete Kessler Tool & Die' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Delete Kessler Tool & Die?' })).toContainText(
    `Its ${impact.contacts} contacts and ${impact.deals} deals stay in Accountable with no organization.`,
  );
  await page.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByText('Organization deleted')).toBeVisible();

  // Its contacts stay, with no organization.
  const contacts = await api<Page<{ organization_id: number | null }>>('/api/contacts?page_size=100');
  expect(contacts.total).toBe(68);
  expect(contacts.items.every((c) => c.organization_id !== kessler.id)).toBe(true);
});

test('record pages link to each other', async ({ page }) => {
  const org = await apiSend<{ id: number }>('POST', '/api/organizations', {
    name: 'Linkwell Industries',
    industry: 'Retail',
  });
  const contact = await apiSend<{ id: number }>('POST', '/api/contacts', {
    name: 'Rosa Linkwell',
    organization_id: org.id,
  });
  await apiSend('POST', '/api/deals', {
    name: 'Linkwell shelving',
    value: 12000,
    organization_id: org.id,
    contact_id: contact.id,
  });

  await page.goto('/organizations?q=Linkwell');
  await tableRows(page, 'Organizations').first().click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Linkwell Industries' })).toBeVisible();

  await page.getByRole('link', { name: 'Rosa Linkwell' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Rosa Linkwell' })).toBeVisible();
  await page.getByRole('link', { name: 'Linkwell shelving' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Linkwell shelving' })).toBeVisible();
  await page.getByRole('link', { name: 'Linkwell Industries' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Linkwell Industries' })).toBeVisible();

  // Enter on a row opens it too.
  await page.getByRole('link', { name: 'Organizations' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Linkwell');
  const row = tableRows(page, 'Organizations').first();
  await expect(row).toContainText('Linkwell Industries');
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Linkwell Industries' })).toBeVisible();
});
