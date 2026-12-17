import { backgroundOf, brandImages } from '@/modules/site-settings'
import { manifestFor } from '@/modules/pwa'
import { currentSettings } from '@/server/request'
import { shopper } from '../shopper'

// Per-shop and per-setting, so it must never be cached at build time.
export const dynamic = 'force-dynamic'

/** J6: the shop's installable-app manifest, with the PWA module on. */
export const GET = async () => {
  const [{ store, business, on }, { design }] = await Promise.all([shopper(), currentSettings()])
  if (!on('pwa')) return new Response(null, { status: 404 })
  return Response.json(
    manifestFor(
      {
        name: store.name,
        icon: brandImages(design).favicon,
        accent: design.colors.accent,
        background: backgroundOf(design),
      },
      business.pwa,
    ),
    { headers: { 'content-type': 'application/manifest+json' } },
  )
}
