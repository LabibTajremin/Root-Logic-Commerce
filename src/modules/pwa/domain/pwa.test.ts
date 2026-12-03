import { describe, expect, it } from 'vitest'
import { assetLinks, manifestFor, pwaSchema } from './pwa'

const fp = Array.from({ length: 32 }, () => 'AB').join(':')

describe('PWA (J6)', () => {
  it('builds the manifest with a short name', () => {
    const shop = {
      name: 'Rahman Tea House',
      icon: '/icon.svg',
      accent: '#4F46E5',
      background: '#fff',
    }
    expect(manifestFor(shop, pwaSchema.parse({}))).toMatchObject({
      name: 'Rahman Tea House',
      short_name: 'Rahman Tea H',
      display: 'standalone',
      theme_color: '#4F46E5',
      icons: [{ src: '/icon.svg' }],
    })
    expect(manifestFor(shop, pwaSchema.parse({ shortName: 'Tea' })).short_name).toBe('Tea')
  })
  it('asset links need a package; fingerprints are checked', () => {
    expect(assetLinks(pwaSchema.parse({}))).toBeNull()
    expect(
      assetLinks(
        pwaSchema.parse({ androidPackage: 'com.rahman.tea', androidFingerprints: `${fp}\n${fp}` }),
      ),
    ).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.rahman.tea',
          sha256_cert_fingerprints: [fp, fp],
        },
      },
    ])
    expect(pwaSchema.safeParse({ androidPackage: 'not a package' }).success).toBe(false)
    expect(pwaSchema.safeParse({ androidFingerprints: 'AB:CD' }).success).toBe(false)
  })
})
