import { describe, expect, it } from 'vitest'
import { crossSite } from './cross-site'

const req = (method: string, headers: Record<string, string>) =>
  new Request('http://shop.test/api/auth/sign-in/email', { method, headers })

describe('crossSite', () => {
  it('lets reads and same-host writes through', () => {
    expect(crossSite(req('GET', { origin: 'https://evil.example' }))).toBe(false)
    expect(crossSite(req('POST', { origin: 'https://shop.test', host: 'shop.test' }))).toBe(false)
    expect(
      crossSite(req('POST', { origin: 'https://a.test', host: 'x', 'x-forwarded-host': 'a.test' })),
    ).toBe(false)
    expect(crossSite(req('POST', {}))).toBe(false)
  })
  it('refuses writes from another site', () => {
    expect(crossSite(req('POST', { origin: 'https://evil.example', host: 'shop.test' }))).toBe(true)
    expect(crossSite(req('POST', { origin: 'null', host: 'shop.test' }))).toBe(true)
    expect(crossSite(req('POST', { 'sec-fetch-site': 'cross-site' }))).toBe(true)
  })
})
