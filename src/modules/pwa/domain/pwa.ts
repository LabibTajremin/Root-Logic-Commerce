import { z } from 'zod'

/** J6: the installed app's short name and, for the branded Android app (TWA), its signing. */
export const pwaSchema = z
  .object({
    shortName: z.string().trim().max(12).default(''),
    androidPackage: z
      .string()
      .trim()
      .regex(/^([a-zA-Z][\w]*\.)+[a-zA-Z][\w]*$|^$/)
      .default(''),
    // SHA-256 signing-certificate fingerprints, one per line (AA:BB:…).
    androidFingerprints: z
      .string()
      .trim()
      .regex(/^((?:[0-9A-F]{2}:){31}[0-9A-F]{2}\s*)*$/i)
      .default(''),
  })
  .prefault({})
export type PwaSettings = z.infer<typeof pwaSchema>

/** The web app manifest for this shop. */
export const manifestFor = (
  shop: { name: string; icon: string; accent: string; background: string },
  s: PwaSettings,
) => ({
  name: shop.name,
  short_name: s.shortName || shop.name.slice(0, 12),
  start_url: '/',
  scope: '/',
  display: 'standalone',
  theme_color: shop.accent,
  background_color: shop.background,
  icons: [{ src: shop.icon, sizes: 'any', purpose: 'any' }],
})

/** Digital Asset Links for the Android app; null until the owner adds the package. */
export const assetLinks = (s: PwaSettings) =>
  s.androidPackage
    ? [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: s.androidPackage,
            sha256_cert_fingerprints: s.androidFingerprints.split(/\s+/).filter(Boolean),
          },
        },
      ]
    : null

/** Network first for pages; the offline page when there is no network. */
export const serviceWorker = `const OFFLINE = '/offline'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('rlc-v1').then((c) => c.add(OFFLINE)))
  self.skipWaiting()
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)))
})
`
