import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { todayIso } from '@/lib/format';
import { fakeApi, renderWithApp } from '@/test/render';
import { DealForm } from './DealForm';

const contacts = {
  items: [
    { id: 7, name: 'Maria Chen', organization_id: 3, organization_name: 'Northwind Supply' },
    { id: 8, name: 'Sam Ortiz', organization_id: null, organization_name: null },
  ],
  total: 2,
  page: 1,
  page_size: 20,
  counts: { all: 2, lead: 2, qualified: 0, customer: 0 },
};
const organizations = {
  items: [
    { id: 3, name: 'Northwind Supply' },
    { id: 4, name: 'Bluegate Freight' },
  ],
  total: 2,
  page: 1,
  page_size: 20,
};

function setup() {
  const api = fakeApi({
    '/api/contacts': contacts,
    '/api/organizations': organizations,
    'POST /api/deals': (_url: URL, init?: RequestInit) => ({ id: 99, ...JSON.parse(String(init?.body)) }),
  });
  vi.stubGlobal('fetch', api.fetch);
  const onOpenChange = vi.fn();
  renderWithApp(<DealForm open onOpenChange={onOpenChange} />);
  return { api, onOpenChange, user: userEvent.setup() };
}

const stage = () => screen.getByLabelText(/^Stage/);
const probability = () => screen.getByLabelText(/^Probability of close/);
const closeDate = () => screen.getByLabelText(/^Close date/);

describe('DealForm', () => {
  it('starts with the first field focused and New at its usual 10%', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'New deal' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveFocus();
    expect(stage()).toHaveValue('new');
    expect(probability()).toHaveValue('10');
  });

  it("fills in the stage's usual probability, with a note", async () => {
    const { user } = setup();
    await user.selectOptions(stage(), 'proposal');
    expect(probability()).toHaveValue('50');
    expect(screen.getByText("Set to Proposal's usual 50%")).toBeInTheDocument();
    expect(probability()).toHaveAccessibleDescription("Set to Proposal's usual 50%");
    await user.selectOptions(stage(), 'negotiation');
    expect(probability()).toHaveValue('75');
    expect(screen.getByText("Set to Negotiation's usual 75%")).toBeInTheDocument();
  });

  it("fills in today's close date for Won and Lost", async () => {
    const { user } = setup();
    expect(closeDate()).not.toHaveValue(todayIso());
    await user.selectOptions(stage(), 'won');
    expect(closeDate()).toHaveValue(todayIso());
    expect(probability()).toHaveValue('100');
    expect(screen.getByText('Set to today')).toBeInTheDocument();

    await user.clear(closeDate());
    await user.type(closeDate(), '2026-11-30');
    await user.selectOptions(stage(), 'lost');
    expect(closeDate()).toHaveValue(todayIso());
    expect(probability()).toHaveValue('0');
  });

  it('keeps hand edits made after picking a stage', async () => {
    const { user, api, onOpenChange } = setup();
    await user.type(screen.getByLabelText(/^Name/), 'Fleet tracking rollout');
    await user.type(screen.getByLabelText(/^Value/), '48,000');
    await user.selectOptions(stage(), 'won');
    await user.clear(probability());
    await user.type(probability(), '90');
    expect(screen.queryByText("Set to Won's usual 100%")).not.toBeInTheDocument();
    await user.clear(closeDate());
    await user.type(closeDate(), '2026-12-01');
    expect(screen.queryByText('Set to today')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save deal' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const post = api.calls.find((c) => c.method === 'POST');
    expect(post?.body).toEqual({
      name: 'Fleet tracking rollout',
      organization_id: null,
      contact_id: null,
      stage: 'won',
      value: 48000,
      probability: 90,
      close_date: '2026-12-01',
    });
  });

  it('says which required fields are missing', async () => {
    const { user, api } = setup();
    // Leaving a field shows its message.
    await user.click(screen.getByLabelText(/^Name/));
    await user.tab();
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');

    await user.clear(probability());
    await user.type(probability(), '120');
    await user.clear(closeDate());
    await user.click(screen.getByRole('button', { name: 'Save deal' }));
    expect(await screen.findByText('Enter a value from $0 to $1,000,000,000')).toBeInTheDocument();
    expect(screen.getByText('Enter a probability from 0 to 100')).toBeInTheDocument();
    expect(screen.getByText('Enter a close date')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription('Enter a name');
    expect(api.calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('fills in an empty organization from the main contact', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }));
    const list = await screen.findByRole('listbox');
    await user.click(await within(list).findByText('Maria Chen'));
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Maria Chen');
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent('Northwind Supply');
    expect(screen.getByText('Filled in from Maria Chen')).toBeInTheDocument();
  });

  it("doesn't replace an organization already picked", async () => {
    const { user } = setup();
    await user.click(screen.getByRole('combobox', { name: 'Organization' }));
    await user.click(await within(await screen.findByRole('listbox')).findByText('Bluegate Freight'));
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }));
    await user.click(await within(await screen.findByRole('listbox')).findByText('Maria Chen'));
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent('Bluegate Freight');
  });

  it('puts the server\'s field errors under their fields', async () => {
    const api = fakeApi({
      'POST /api/deals': () =>
        new Response(JSON.stringify({ errors: { contact_id: 'Pick a contact from the list' } }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        }),
    });
    vi.stubGlobal('fetch', api.fetch);
    renderWithApp(<DealForm open onOpenChange={() => {}} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^Name/), 'Dock doors');
    await user.type(screen.getByLabelText(/^Value/), '1000');
    await user.click(screen.getByRole('button', { name: 'Save deal' }));
    expect(await screen.findByText('Pick a contact from the list')).toBeInTheDocument();
  });
});
