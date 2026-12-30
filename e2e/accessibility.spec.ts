import AxeBuilder from '@axe-core/playwright';
import { expect, startFromSampleData, test } from './support/fixtures';
import { everyPage, waitForData } from './support/pages';

startFromSampleData();

/**
 * axe-core's contrast check, WCAG AA (spec 1.8), on every page in each mode. It can't check hover,
 * focus, open dialogs or menus, and reports "incomplete" when it can't tell an element's background.
 */
for (const mode of ['light', 'dark'] as const) {
  test(`every page meets WCAG AA contrast in ${mode} mode`, async ({ page }) => {
    // Eight pages take about 30 seconds, and axe takes longer when it has failures to report.
    test.setTimeout(180_000);
    await page.addInitScript((theme) => localStorage.setItem('accountable-theme', theme), mode);

    for (const { name, url } of await everyPage()) {
      await test.step(name, async () => {
        await page.goto(url);
        await waitForData(page);
        const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        const failures = violations.flatMap((rule) =>
          rule.nodes.map((node) => `${node.target.join(' ')}: ${node.any.map((check) => check.message).join(' ')}`),
        );
        expect.soft(failures, `${name}, ${mode} mode`).toEqual([]);
      });
    }
  });
}
