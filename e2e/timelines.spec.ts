import { apiSend, expect, startFromSampleData, test, todayIso } from './support/fixtures';

startFromSampleData();

/** An organization with one contact, who is the main contact on one deal. */
async function makeRecords(tag: string) {
  const org = await apiSend<{ id: number }>('POST', '/api/organizations', { name: `${tag} Holdings` });
  const contact = await apiSend<{ id: number }>('POST', '/api/contacts', {
    name: `Tess ${tag}`,
    organization_id: org.id,
  });
  const deal = await apiSend<{ id: number }>('POST', '/api/deals', {
    name: `${tag} rollout`,
    value: 30000,
    organization_id: org.id,
    contact_id: contact.id,
  });
  return { org, contact, deal };
}

/** A date some days from today, as a date field holds it and as the app shows it. */
function daysFromToday(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const shown = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return { iso, shown };
}

test('a call on a contact and a note on a deal show in every timeline they belong to', async ({ page }) => {
  const { org, contact, deal } = await makeRecords('Larkspur');
  const followUp = daysFromToday(3);
  const timeline = page.getByRole('list', { name: 'Timeline, newest first' }).getByRole('listitem');

  // A call with a follow-up, on the contact
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  const composer = page.getByRole('form', { name: 'Log activity' });
  await expect(composer.getByLabel('Description')).toBeFocused();
  await composer.getByRole('button', { name: 'Call', exact: true }).click();
  await expect(composer.getByRole('button', { name: 'Call', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await composer.getByLabel('Description').fill('Talked through the rollout dates');
  await composer.getByLabel('Follow-up date').fill(followUp.iso);
  await composer.getByRole('button', { name: 'Save call' }).click();
  await expect(page.getByText('Call saved')).toBeVisible();
  await expect(composer.getByLabel('Description')).toHaveValue('');
  await expect(timeline.first()).toContainText('Talked through the rollout dates');
  await expect(timeline.first()).toContainText('Call · Just now');
  await expect(timeline.first()).toContainText(`Follow up ${followUp.shown}`);

  // A note on the deal, saved with Ctrl+Enter
  await page.goto(`/deals/${deal.id}`);
  await composer.getByLabel('Description').fill('Sent the revised quote');
  await page.keyboard.press('Control+Enter');
  await expect(page.getByText('Note saved')).toBeVisible();
  await expect(timeline.first()).toContainText('Sent the revised quote');
  await expect(timeline.first()).toContainText('Note · Just now');

  // The contact's timeline rolls up the deal where they're the main contact, newest first.
  await page.goto(`/contacts/${contact.id}`);
  await expect(timeline).toHaveCount(2);
  await expect(timeline.nth(0)).toContainText('Sent the revised quote');
  await expect(timeline.nth(0)).toContainText('Note on Larkspur rollout');
  await expect(timeline.nth(1)).toContainText('Talked through the rollout dates');

  // The organization's timeline has both, each naming its record.
  await page.goto(`/organizations/${org.id}`);
  await expect(timeline).toHaveCount(2);
  await expect(timeline.nth(0)).toContainText('Note on Larkspur rollout');
  await expect(timeline.nth(1)).toContainText('Call on Tess Larkspur');
  await timeline.nth(1).getByRole('link', { name: 'Tess Larkspur' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tess Larkspur' })).toBeVisible();
});

test('a follow-up can be marked done and not done', async ({ page }) => {
  const { contact } = await makeRecords('Foxglove');
  await apiSend('POST', '/api/activities', {
    type: 'email',
    contact_id: contact.id,
    description: 'Send the warranty terms',
    follow_up_date: todayIso(),
  });
  await page.goto(`/contacts/${contact.id}`);
  const done = page.getByRole('checkbox', { name: 'Done' });
  await expect(done).not.toBeChecked();
  await done.click();
  await expect(done).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Done' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Done' }).click();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Done' })).not.toBeChecked();
});

test('a stage change appears in the timeline, with no Edit or Delete', async ({ page }) => {
  const { deal, contact } = await makeRecords('Sorrel');
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit deal' });
  await edit.getByRole('combobox', { name: /^Stage/ }).selectOption('qualified');
  await edit.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();

  const timeline = page.getByRole('list', { name: 'Timeline, newest first' }).getByRole('listitem');
  await expect(timeline.first()).toContainText('Moved from New to Qualified');
  await expect(timeline.first()).toContainText('Stage change · Just now');
  await expect(timeline.first().getByRole('button')).toHaveCount(0);

  // It shows on the main contact's timeline too.
  await page.goto(`/contacts/${contact.id}`);
  await expect(timeline.first()).toContainText('Moved from New to Qualified');
  await expect(timeline.first()).toContainText('Stage change on Sorrel rollout');
});

test('edit and delete an activity', async ({ page }) => {
  const { contact } = await makeRecords('Yarrow');
  await apiSend('POST', '/api/activities', { type: 'call', contact_id: contact.id, description: 'Left a voicemail' });
  await page.goto(`/contacts/${contact.id}`);
  const timeline = page.getByRole('list', { name: 'Timeline, newest first' }).getByRole('listitem');
  await expect(timeline.first()).toContainText('Left a voicemail');

  const menu = page.getByRole('button', { name: 'Edit or delete this call' });
  await menu.click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit call' });
  await edit.getByLabel('Description').fill('Spoke with Tess about the spring order');
  await edit.getByRole('button', { name: 'Email', exact: true }).click();
  await edit.getByRole('button', { name: 'Save email' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText('Email saved')).toBeVisible();
  await expect(timeline.first()).toContainText('Spoke with Tess about the spring order');
  await expect(timeline.first()).toContainText('Email · Just now');

  await page.getByRole('button', { name: 'Edit or delete this email' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete this email?' });
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete email' }).click();
  await expect(page.getByText('Email deleted')).toBeVisible();
  await expect(page.getByText('Nothing logged yet')).toBeVisible();
});

test('a description is needed, and "when" can\'t be in the future', async ({ page }) => {
  const { contact } = await makeRecords('Tansy');
  await page.goto(`/contacts/${contact.id}`);
  const composer = page.getByRole('form', { name: 'Log activity' });
  await composer.getByRole('button', { name: 'Save note' }).click();
  await expect(composer.getByText('Enter a description')).toBeVisible();
  await expect(composer.getByLabel('Description')).toBeFocused();

  const tomorrow = daysFromToday(1).iso;
  await composer.getByLabel('Description').fill('Planning call');
  await composer.getByLabel('When').fill(`${tomorrow}T09:00`);
  await composer.getByRole('button', { name: 'Save note' }).click();
  await expect(composer.getByText('Pick a time that has already happened')).toBeVisible();
  await expect(page.getByText('Nothing logged yet')).toBeVisible();
});
