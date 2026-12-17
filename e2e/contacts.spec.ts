import { api, apiSend, expect, startFromSampleData, tableRows, test } from './support/fixtures';

type Page<T> = { items: T[]; total: number; counts: Record<string, number> };
type Contact = { id: number; name: string; status: string; organization_name: string | null };

startFromSampleData();

test('add, find, sort, edit and delete a contact', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page.getByText('68 contacts')).toBeVisible();

  // Add, picking an organization
  await page.getByRole('button', { name: 'New contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'New contact' });
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await dialog.getByLabel('Name').fill('Quinn Okafor');
  await dialog.getByLabel('Email').fill('quinn@');
  await dialog.getByLabel('Phone').click();
  await expect(dialog.getByText('Enter an email address like name@company.com')).toBeVisible();
  await dialog.getByLabel('Email').fill('quinn.okafor@bluegatefreight.com');
  await dialog.getByLabel('Phone').fill('(555) 010-2030');
  await dialog.getByLabel('Job title').fill('Dispatch Lead');
  await dialog.getByRole('combobox', { name: 'Organization' }).click();
  await page.getByRole('combobox', { name: 'Search organizations' }).fill('bluegate');
  await page.getByRole('option', { name: 'Bluegate Freight' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveText('Bluegate Freight');
  await dialog.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByText('Contact saved')).toBeVisible();
  await expect(page.getByText('69 contacts')).toBeVisible();

  // Find it: search matches the organization's name, the email and the job title
  const search = page.getByRole('searchbox', { name: 'Search contacts' });
  const rows = tableRows(page, 'Contacts');
  for (const term of ['okafor', 'QUINN.OKAFOR@', 'dispatch lead']) {
    await search.fill(term);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Quinn Okafor');
  }
  await search.fill('bluegate');
  await expect(rows.filter({ hasText: 'Quinn Okafor' })).toHaveCount(1);
  await expect(rows.first()).toContainText('Bluegate Freight');

  // Sort by status: Lead, Qualified, Customer, then the other way
  await search.fill('');
  await expect(rows).toHaveCount(50);
  const status = page.getByRole('columnheader', { name: 'Status' });
  await status.getByRole('button').click();
  await expect(status).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first()).toContainText('Lead');
  await status.getByRole('button').click();
  await expect(status).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('Customer');
  await expect(page.getByText('1–50 of 69')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('51–69 of 69')).toBeVisible();
  await expect(rows).toHaveCount(19);

  // Edit
  await page.goto('/contacts?q=okafor');
  await page.getByRole('button', { name: 'Edit Quinn Okafor' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit contact' });
  await edit.getByRole('combobox', { name: 'Status' }).selectOption('qualified');
  await edit.getByRole('button', { name: 'Save contact' }).click();
  await expect(edit).toBeHidden();
  await expect(rows.first()).toContainText('Qualified');
  await page.reload();
  await expect(rows.first()).toContainText('Qualified');

  // Delete
  await page.getByRole('button', { name: 'Delete Quinn Okafor' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Quinn Okafor?' });
  await expect(confirm).toContainText('No deals or activities are linked to them.');
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete contact' }).click();
  await expect(page.getByText('Contact deleted')).toBeVisible();
  await expect(page.getByText('No contacts match “okafor”.')).toBeVisible();
});

test("the delete dialog says what happens to a contact's deals and activities", async ({ page }) => {
  const contacts = await api<Page<Contact>>('/api/contacts?page_size=100');
  let picked: { contact: Contact; deals: number; activities: number } | undefined;
  for (const contact of contacts.items) {
    const impact = await api<{ deals: number; activities: number }>(`/api/contacts/${contact.id}/delete-impact`);
    if (impact.deals >= 2 && impact.activities >= 2) {
      picked = { contact, ...impact };
      break;
    }
  }
  expect(picked, 'a sample contact with deals and activities').toBeDefined();
  const { contact, deals, activities } = picked!;

  const before = contacts.total;
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alertdialog', { name: `Delete ${contact.name}?` })).toContainText(
    `The ${deals} deals where ${contact.name} is the main contact stay, with no main contact. ` +
      `The ${activities} activities logged on ${contact.name} are deleted.`,
  );
  await page.getByRole('button', { name: 'Delete contact' }).click();
  // Deleting from its page goes back to the table.
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByText('Contact deleted')).toBeVisible();
  await expect(page.getByText(`${before - 1} contacts`)).toBeVisible();
});

test('the status filter, and "New lead" from the Leads filter', async ({ page }) => {
  const all = await api<Page<Contact>>('/api/contacts');
  await page.goto('/contacts');
  const filter = page.getByRole('group', { name: 'Status' });
  await expect(filter.getByRole('button', { name: `All ${all.counts.all}` })).toHaveAttribute('aria-pressed', 'true');

  await filter.getByRole('button', { name: `Leads ${all.counts.lead}` }).click();
  await expect(page).toHaveURL(/status=lead/);
  await expect(page.getByText(`${all.counts.lead} contacts`)).toBeVisible();
  const chips = tableRows(page, 'Contacts').locator('td:nth-child(6)');
  await expect(chips.first()).toHaveText('Lead');
  expect(new Set(await chips.allTextContents())).toEqual(new Set(['Lead']));

  await page.getByRole('button', { name: 'New lead' }).click();
  const dialog = page.getByRole('dialog', { name: 'New contact' });
  await expect(dialog.getByRole('combobox', { name: 'Status' })).toHaveValue('lead');
  await dialog.getByLabel('Name').fill('Lena Novak');
  await dialog.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByText('Contact saved')).toBeVisible();
  await expect(filter.getByRole('button', { name: `Leads ${all.counts.lead + 1}` })).toBeVisible();

  await filter.getByRole('button', { name: /^Customers/ }).click();
  await expect(page.getByRole('button', { name: 'New customer' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'New lead' })).toBeVisible();
});

test('a contact page links to its organization and deals', async ({ page }) => {
  const org = await apiSend<{ id: number }>('POST', '/api/organizations', { name: 'Tidewater Mills' });
  const contact = await apiSend<{ id: number }>('POST', '/api/contacts', {
    name: 'Iris Tidewater',
    email: 'iris@tidewatermills.com',
    organization_id: org.id,
  });
  await apiSend('POST', '/api/deals', { name: 'Mill sensors', value: 9000, contact_id: contact.id });

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('link', { name: 'iris@tidewatermills.com' })).toHaveAttribute(
    'href',
    'mailto:iris@tidewatermills.com',
  );
  await page.getByRole('link', { name: 'Mill sensors' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mill sensors' })).toBeVisible();
  await page.getByRole('link', { name: 'Iris Tidewater' }).click();
  await page.getByRole('link', { name: 'Tidewater Mills' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tidewater Mills' })).toBeVisible();
  await expect(page.getByRole('region', { name: /^Contacts/ })).toContainText('Iris Tidewater');
});
