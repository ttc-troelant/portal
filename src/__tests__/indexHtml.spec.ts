import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

// WCAG 3.1.1 (language of page) and 2.4.2 (page titled). Both live in index.html, so a
// component test cannot see them. Playwright checks the same on the rendered page.
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../index.html'), 'utf8')

describe('index.html', () => {
  it('declares the page language as Dutch', () => {
    expect(html).toMatch(/<html[^>]*\slang="nl"/)
  })

  it('has a descriptive title that is not the Vite default', () => {
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1]?.trim()

    expect(title).toBeTruthy()
    expect(title).toContain('TTC Troelant')
    expect(title).not.toBe('Vite App')
  })

  it('allows zooming (WCAG 1.4.4): the viewport does not disable scaling', () => {
    const viewport = /<meta[^>]*name="viewport"[^>]*content="([^"]*)"/.exec(html)?.[1] ?? ''

    expect(viewport).toContain('width=device-width')
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/)
    expect(viewport).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\s|,|$)/)
  })
})
