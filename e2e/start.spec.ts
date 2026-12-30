import { expect, startFromSampleData, tableRows, test } from './support/fixtures';

startFromSampleData();

test('the app opens on the dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'New deal' })).toBeVisible();
});

test('every page shows the sample data', async ({ page }) => {
  await page.goto('/organizations');
  await expect(page.getByText('24 organizations')).toBeVisible();
  await expect(tableRows(page, 'Organizations')).toHaveCount(24);

  await page.getByRole('link', { name: 'Contacts' }).click();
  await expect(page.getByText('68 contacts')).toBeVisible();
  await expect(tableRows(page, 'Contacts')).toHaveCount(50);
  await expect(page.getByText('1–50 of 68')).toBeVisible();

  await page.getByRole('link', { name: 'Deals' }).click();
  await expect(page.getByText('90 deals')).toBeVisible();
  await expect(tableRows(page, 'Deals')).toHaveCount(50);

  await page.goto('/organizations?q=Kessler');
  // Waits for the search's result: while the list loads, its only row says "Loading...".
  await tableRows(page, 'Organizations').filter({ hasText: 'Kessler Tool & Die' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kessler Tool & Die' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Timeline, newest first' }).getByRole('listitem').first()).toBeVisible();
});
