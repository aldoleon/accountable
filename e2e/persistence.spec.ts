import {
  expect,
  resetData,
  restartBackend,
  SEED_TIMEOUT,
  startFromSampleData,
  tableRows,
  test,
} from './support/fixtures';

startFromSampleData();

test('records stay after a restart, and the reset brings back the sample data without them', async ({ page }) => {
  // Restarting the backend and running the seed each start a new Python.
  test.setTimeout(SEED_TIMEOUT * 2);

  await page.goto('/organizations');
  await expect(page.getByText('24 organizations')).toBeVisible();
  await page.getByRole('button', { name: 'New organization' }).click();
  const org = page.getByRole('dialog', { name: 'New organization' });
  await org.getByLabel('Name').fill('Persimmon Labs');
  await org.getByRole('button', { name: 'Save organization' }).click();
  await expect(page.getByText('Organization saved')).toBeVisible();

  await page.goto('/contacts');
  await page.getByRole('button', { name: 'New contact' }).click();
  const contact = page.getByRole('dialog', { name: 'New contact' });
  await contact.getByLabel('Name').fill('Pia Persimmon');
  await contact.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByText('Contact saved')).toBeVisible();

  await restartBackend();
  await page.goto('/organizations?q=persimmon');
  await expect(tableRows(page, 'Organizations')).toHaveCount(1);
  await expect(tableRows(page, 'Organizations').first()).toContainText('Persimmon Labs');
  await page.goto('/contacts?q=persimmon');
  await expect(tableRows(page, 'Contacts').first()).toContainText('Pia Persimmon');

  await resetData();
  await page.goto('/organizations?q=persimmon');
  await expect(page.getByText('No organizations match “persimmon”.')).toBeVisible();
  await page.goto('/organizations');
  await expect(page.getByText('24 organizations')).toBeVisible();
  await page.goto('/contacts');
  await expect(page.getByText('68 contacts')).toBeVisible();
});
