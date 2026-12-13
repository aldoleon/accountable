import { chromium } from '@playwright/test';
import { E2E } from '../playwright.config';

/**
 * Loads the app once before the tests start. The dev server answers as soon as
 * it's listening, but compiles the app on the first visit, which can take half
 * a minute on a cold cache. Without this, the first test would pay for it.
 */
export default async function warmUp() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${E2E.webPort}/`, { timeout: 180_000 });
    await page.getByRole('navigation', { name: 'Sections' }).waitFor({ timeout: 180_000 });
  } finally {
    await browser.close();
  }
}
