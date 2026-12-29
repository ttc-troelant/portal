import axe, { type AxeResults, type Result, type RunOptions } from 'axe-core'

/**
 * Same helper as ui-core/tests/helpers/axe.ts (a submodule cannot hand its test files to the app).
 * Keep the two in step.
 *
 * Accessibility check for a rendered component, for use in a jsdom test
 * (the apps run all tests in jsdom). It checks against WCAG 2.0, 2.1 and 2.2 level A and AA.
 *
 * What it cannot judge in jsdom, which has no layout or painting:
 *  - colour contrast: covered by ui-core tests/tokens.spec.ts (token pairs) and by Playwright on a page
 *  - target size (WCAG 2.5.8) and anything that needs real geometry: covered by Playwright
 *  - page level rules (title, lang, landmarks, one h1): a fragment is not a page, so they are off
 *    here and checked on whole pages in Playwright
 * Keyboard operation and screen reader behaviour still need a manual check (CLAUDE.md 3.4).
 */
const FRAGMENT_RULES_OFF = [
  'color-contrast',
  'target-size',
  'region',
  'landmark-one-main',
  'page-has-heading-one',
  'document-title',
  'html-has-lang',
  'html-lang-valid',
]

export async function a11yViolations(
  container: Element,
  options: RunOptions = {},
): Promise<Result[]> {
  const rules = Object.fromEntries(FRAGMENT_RULES_OFF.map((id) => [id, { enabled: false }]))
  const results: AxeResults = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules,
    ...options,
  })
  return results.violations
}

/** A short, readable summary for the assertion message. */
export function describeViolations(violations: Result[]): string {
  return violations
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
    .join('\n')
}
