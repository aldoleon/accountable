import type { Page } from '@playwright/test';
import { expect, resetData, SEED_TIMEOUT, startFromSampleData, test } from './support/fixtures';
import { everyPage, panels, waitForData } from './support/pages';

/** The page and panel colors of each mode (spec 2.1). */
const LIGHT = { page: 'rgb(240, 244, 245)', panel: 'rgb(255, 255, 255)' };
const DARK = { page: 'rgb(4, 35, 46)', panel: 'rgb(0, 0, 0)' };

startFromSampleData();

/** Checks the page background, the top bar and the first panel on the page. */
async function expectColors(page: Page, mode: typeof LIGHT) {
  await expect(page.locator('body')).toHaveCSS('background-color', mode.page);
  await expect(page.getByRole('banner')).toHaveCSS('background-color', mode.panel);
  await expect(panels(page).first()).toHaveCSS('background-color', mode.panel);
}

const toDark = (page: Page) => page.getByRole('button', { name: 'Switch to dark mode' });
const toLight = (page: Page) => page.getByRole('button', { name: 'Switch to light mode' });

test('light mode is the default', async ({ page }) => {
  await page.goto('/');
  await expect(toDark(page)).toBeVisible();
  await expectColors(page, LIGHT);
});

test('the toggle switches every page and back', async ({ page }) => {
  for (const { name, url } of await everyPage()) {
    await test.step(name, async () => {
      await page.goto(url);
      await waitForData(page);
      await toDark(page).click();
      await expectColors(page, DARK);
      await toLight(page).click();
      await expectColors(page, LIGHT);
    });
  }
});

test('the choice is remembered after a reload, both ways', async ({ page }) => {
  await page.goto('/deals');
  await toDark(page).click();
  await page.reload();
  await expect(toLight(page)).toBeVisible();
  await expectColors(page, DARK);

  await toLight(page).click();
  await page.reload();
  await expect(toDark(page)).toBeVisible();
  await expectColors(page, LIGHT);
});

test('a dark page is dark before its body is parsed, so it never flashes light', async ({ page }) => {
  await page.goto('/');
  await toDark(page).click();

  // Records the mode at the first moment <body> exists, before the app's own code has run.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      const html = document.documentElement;
      Object.assign(window, {
        whenBodyAppeared: { dark: html.classList.contains('dark'), colorScheme: html.style.colorScheme },
      });
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();

  expect(await page.evaluate(() => (window as unknown as { whenBodyAppeared: unknown }).whenBodyAppeared)).toEqual({
    dark: true,
    colorScheme: 'dark',
  });
});

test('the choice is kept when the sample data is reset', async ({ page }) => {
  test.setTimeout(SEED_TIMEOUT);
  await page.goto('/');
  await toDark(page).click();

  await resetData();
  await page.reload();
  await expect(toLight(page)).toBeVisible();
  await expectColors(page, DARK);
});

test('the charts follow the mode', async ({ page }) => {
  await page.goto('/');
  const line = page.getByRole('region', { name: 'Revenue won by month' }).locator('.recharts-area-curve');
  const stroke = () => line.evaluate((path) => getComputedStyle(path).stroke);

  // Primary text in each mode (spec 2.1): #037E5E, then #4FE0B8.
  await expect.poll(stroke).toBe('rgb(3, 126, 94)');
  await toDark(page).click();
  await expect.poll(stroke).toBe('rgb(79, 224, 184)');
});
