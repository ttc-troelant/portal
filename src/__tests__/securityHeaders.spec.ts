import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

// Netlify publishes public/_headers as response headers for every page of the site.
// These tests prove the security baseline from CLAUDE.md section 3.3 is present and not weakened.
const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>
}
const file = readFileSync(join(root, 'public/_headers'), 'utf8')

function parseHeaders(text: string): Map<string, string> {
  const headers = new Map<string, string>()
  let inCatchAll = false
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      inCatchAll = line.trim() === '/*'
      continue
    }
    if (!inCatchAll) continue
    const index = line.indexOf(':')
    headers.set(line.slice(0, index).trim().toLowerCase(), line.slice(index + 1).trim())
  }
  return headers
}

function parseCsp(value: string): Map<string, string[]> {
  const directives = new Map<string, string[]>()
  for (const part of value.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/)
    if (name) directives.set(name, sources)
  }
  return directives
}

const headers = parseHeaders(file)
const csp = parseCsp(headers.get('content-security-policy') ?? '')

describe('public/_headers', () => {
  it('applies to every path', () => {
    expect(headers.size).toBeGreaterThan(0)
  })

  it('stops MIME sniffing and framing, and limits referrers', () => {
    expect(headers.get('x-content-type-options')).toBe('nosniff')
    expect(headers.get('x-frame-options')).toBe('DENY')
    expect(headers.get('referrer-policy')).toBe('no-referrer')
  })

  it('forces HTTPS for a year', () => {
    expect(headers.get('strict-transport-security')).toMatch(/^max-age=31536000\b/)
  })

  it('switches off powerful browser features the site does not use', () => {
    const policy = headers.get('permissions-policy') ?? ''
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment']) {
      expect(policy).toContain(`${feature}=()`)
    }
  })

  it('has a Content-Security-Policy', () => {
    expect(csp.size).toBeGreaterThan(0)
  })

  it('only runs scripts from its own origin, never inline or eval', () => {
    expect(csp.get('script-src')).toEqual(["'self'"])
  })

  // TEMPORARY: PrimeVue injects <style> tags at runtime, and a nonce is not possible on static
  // Netlify hosting. This exception is removed with PrimeVue in milestone P1, when the test below
  // starts to fail on purpose and style-src goes back to 'self' only.
  it('allows inline styles only while PrimeVue is still installed', () => {
    const usesPrimeVue = 'primevue' in packageJson.dependencies
    expect(csp.get('style-src')).toEqual(usesPrimeVue ? ["'self'", "'unsafe-inline'"] : ["'self'"])
  })

  it('blocks plugins, base tag hijacking, framing and cross-site form posts', () => {
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('base-uri')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'none'"])
    expect(csp.get('form-action')).toEqual(["'self'"])
    expect(csp.get('frame-src')).toEqual(["'none'"])
  })

  it('only talks to itself and the club API', () => {
    expect(csp.get('connect-src')).toEqual(["'self'", 'https://api.ttctroelant.be'])
  })

  it('loads fonts and images from itself only, so nothing reaches a third party', () => {
    expect(csp.get('font-src')).toEqual(["'self'"])
    expect(csp.get('img-src')).toEqual(["'self'", 'data:'])
  })

  it('never allows wildcards, plain http, eval or inline scripts anywhere in the policy', () => {
    // style-src is covered by its own test above.
    const all = [...csp].filter(([name]) => name !== 'style-src').flatMap(([, sources]) => sources)
    expect(all).not.toContain('*')
    expect(all.filter((source) => source.startsWith('http:'))).toEqual([])
    expect(all).not.toContain("'unsafe-eval'")
    expect(all).not.toContain("'unsafe-inline'")
  })
})
