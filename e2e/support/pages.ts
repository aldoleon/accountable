import type { Page } from '@playwright/test';
import { api, expect } from './fixtures';

type Deal = { id: number; organization_id: number | null; contact_id: number | null };

/**
 * The eight pages in spec 2.3. The record pages show the biggest open deal that has a contact and
 * an organization, and those two, so each has as much on it as the sample data allows.
 */
export async function everyPage() {
  const deals = (await api<{ items: Deal[] }>('/api/deals?stage=open&sort=value&dir=desc')).items;
  const deal = deals.find((d) => d.contact_id && d.organization_id)!;
  return [
    { name: 'Dashboard', url: '/' },
    { name: 'Organizations', url: '/organizations' },
    { name: 'An organization', url: `/organizations/${deal.organization_id}` },
    { name: 'Contacts', url: '/contacts' },
    { name: 'A contact', url: `/contacts/${deal.contact_id}` },
    { name: 'Deals', url: '/deals' },
    { name: 'A deal', url: `/deals/${deal.id}` },
    { name: 'Pipeline', url: '/pipeline' },
  ];
}

/** The panels in a page's main area: the panel utility, or the panel color on its own. */
export function panels(page: Page) {
  return page.locator('main :is(.panel, .bg-panel)');
}

/** Waits until a page has drawn its data: a panel is showing, nothing says "Loading..." and no request is out. */
export async function waitForData(page: Page) {
  await expect(panels(page).first()).toBeVisible();
  await expect(page.getByText('Loading...', { exact: true })).toHaveCount(0);
  await page.waitForLoadState('networkidle');
}
