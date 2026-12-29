import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Page level accessibility checks (WCAG 2.2 AA) on the rendered site. Unit tests cover single
// components in jsdom, which has no layout. Here the browser judges contrast, target size,
// reflow, the page title, the language and the landmarks. Add every new page to this list.
// Pages behind sign-in need a signed-in session first (add it when the portal is rebuilt in P1).
const pages = [{ name: 'login', path: '/login' }]

// Known gaps of the legacy PrimeVue pages, which milestone P1 replaces. `test.fail` still runs the
// test and expects it to fail, so the gap stays in every report, and the run fails as soon as it
// is fixed: then delete the entry here.
const knownGaps: Record<string, string> = {
  'has no WCAG 2.2 A/AA violations (axe)':
    'PrimeVue login: aria-allowed-attr and color-contrast violations',
  'has exactly one h1': 'The login page has no heading',
  'keeps working with reduced motion':
    'The portal does not load the ui-core stylesheet yet (it would restyle the PrimeVue admin)',
}

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const { name, path } of pages) {
  test.describe(`page: ${name}`, () => {
    test('has no WCAG 2.2 A/AA violations (axe)', async ({ page }) => {
      test.fail(name === 'login', knownGaps['has no WCAG 2.2 A/AA violations (axe)'])
      await page.goto(path)
      await page.locator('#app > *').first().waitFor()

      const results = await new AxeBuilder({ page }).withTags(WCAG).analyze()

      expect(
        results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} element(s))`),
      ).toEqual([])
    })

    test('declares its language and has a descriptive title', async ({ page }) => {
      await page.goto(path)

      await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
      await expect(page).toHaveTitle(/TTC Troelant/)
    })

    test('has exactly one h1', async ({ page }) => {
      test.fail(name === 'login', knownGaps['has exactly one h1'])
      await page.goto(path)

      await expect(page.locator('h1')).toHaveCount(1)
    })

    test('reflows at 320px without horizontal scrolling (WCAG 1.4.10)', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto(path)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })

    test('keeps working with reduced motion', async ({ page }) => {
      test.fail(name === 'login', knownGaps['keeps working with reduced motion'])
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(path)

      const duration = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--duration-state-change'),
      )
      expect(duration.trim()).toBe('0ms')
    })
  })
}
