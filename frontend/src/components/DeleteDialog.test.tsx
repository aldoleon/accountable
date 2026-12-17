import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, renderWithApp } from '@/test/render';
import { DeleteDialog, deleteWording } from './DeleteDialog';

describe('deleteWording', () => {
  it('says an organization keeps its contacts and deals', () => {
    const target = { kind: 'organization', id: 1, name: 'Northwind Supply' } as const;
    expect(deleteWording(target, { contacts: 4, deals: 3 })).toEqual({
      title: 'Delete Northwind Supply?',
      description: 'Its 4 contacts and 3 deals stay in Accountable with no organization.',
    });
    expect(deleteWording(target, { contacts: 1, deals: 0 }).description).toBe(
      'Its 1 contact stays in Accountable with no organization.',
    );
    expect(deleteWording(target, { contacts: 0, deals: 2 }).description).toBe(
      'Its 2 deals stay in Accountable with no organization.',
    );
    expect(deleteWording(target, { contacts: 0, deals: 0 }).description).toBe('It has no contacts or deals.');
  });

  it("says a contact's deals stay and their activities go", () => {
    const target = { kind: 'contact', id: 1, name: 'Maria Chen' } as const;
    expect(deleteWording(target, { deals: 2, activities: 6 }).description).toBe(
      'The 2 deals where Maria Chen is the main contact stay, with no main contact. The 6 activities logged on Maria Chen are deleted.',
    );
    expect(deleteWording(target, { deals: 1, activities: 1 }).description).toBe(
      'The 1 deal where Maria Chen is the main contact stays, with no main contact. The 1 activity logged on Maria Chen is deleted.',
    );
    expect(deleteWording(target, { deals: 0, activities: 3 }).description).toBe(
      'The 3 activities logged on Maria Chen are deleted.',
    );
  });

  it("says a deal's activities go, including its stage changes", () => {
    const target = { kind: 'deal', id: 1, name: 'Fleet tracking rollout' } as const;
    expect(deleteWording(target, { activities: 9, stage_changes: 3 })).toEqual({
      title: 'Delete Fleet tracking rollout?',
      description: 'The 9 activities logged on this deal are deleted, including its stage changes.',
    });
    expect(deleteWording(target, { activities: 1, stage_changes: 1 }).description).toBe(
      'The 1 activity logged on this deal is deleted, including its stage change.',
    );
    expect(deleteWording(target, { activities: 2, stage_changes: 0 }).description).toBe(
      'The 2 activities logged on this deal are deleted.',
    );
  });

  it('asks about an activity by its type', () => {
    expect(deleteWording({ kind: 'activity', id: 1, type: 'call' })).toEqual({ title: 'Delete this call?' });
  });
});

describe('DeleteDialog', () => {
  it('loads the counts when it opens, focuses Cancel and names the action', async () => {
    const api = fakeApi({
      '/api/contacts/7/delete-impact': { deals: 2, activities: 6 },
      'DELETE /api/contacts/7': undefined,
    });
    vi.stubGlobal('fetch', api.fetch);
    const onDeleted = vi.fn();
    renderWithApp(
      <DeleteDialog
        target={{ kind: 'contact', id: 7, name: 'Maria Chen' }}
        open
        onOpenChange={() => {}}
        onDeleted={onDeleted}
      />,
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Maria Chen?' });
    await waitFor(() => expect(dialog).toHaveTextContent('The 2 deals where Maria Chen is the main contact stay'));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    const main = screen.getByRole('button', { name: 'Delete contact' });
    main.click();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(api.calls.map((c) => `${c.method} ${c.url.pathname}`)).toContain('DELETE /api/contacts/7');
  });

  it('names the action for an activity without loading counts', async () => {
    const api = fakeApi({});
    vi.stubGlobal('fetch', api.fetch);
    renderWithApp(<DeleteDialog target={{ kind: 'activity', id: 3, type: 'email' }} open onOpenChange={() => {}} />);
    expect(await screen.findByRole('alertdialog', { name: 'Delete this email?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete email' })).toBeEnabled();
    expect(api.calls).toEqual([]);
  });
});
