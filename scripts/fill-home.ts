// Lighthouse "all home blocks on" (spec §8 / Phase 19): after the Attar Aloy demo seed, adds what
// the demo leaves empty (brands, screenshot reviews) and switches every home section on.
import { readFileSync } from 'node:fs'
import { runtime } from '@/server/runtime'
import { loadTheme } from '@/themes'
import { sectionSchemas, type SectionId } from '@/sections/registry'

const img = (key: string) => new Uint8Array(readFileSync(`scripts/demo/attar-aloy/img/${key}.webp`))

const main = async () => {
  const { config, container: c } = await runtime()
  const store = await c.stores.findBySlug(config.defaultStoreSlug)
  if (!store) throw new Error('[fill-home] no store: run the demo seed first')
  const sid = store.id

  if (!(await c.catalog.listBrands(sid)).length)
    for (const [name, logo] of [
      ['Aloy House', 'oud-al-layl'],
      ['Kasturi & Co', 'black-musk-kasturi'],
      ['Blossom', 'blossom-mist'],
    ] as const) {
      const b = await c.catalog.createBrand(sid, { name })
      const m = await c.media.upload(sid, 'logo', img(logo))
      await c.catalog.updateBrand(sid, b.id, { name, logoId: m.id })
    }
  if (!(await c.reviews.screenshots(sid)).length)
    for (const key of ['reel-wrist-spray', 'reel-amber-glow', 'reel-fresh-mist']) {
      const m = await c.media.upload(sid, 'screenshot', img(key))
      await c.reviews.addScreenshot(sid, m.id, 'Happy customer on WhatsApp')
    }

  const s = await c.settings.get(sid, {
    storeName: 'Attar Aloy',
    design: (await loadTheme('attar-aloy')).defaults,
  })
  const ids = Object.keys(sectionSchemas) as SectionId[]
  await c.settings.saveLayout(
    sid,
    {
      preset: 'general',
      home: ids.map((sectionId) => ({ sectionId, enabled: true, settings: {} })),
    },
    s.version,
  )
  console.log(`[fill-home] every home block on: ${ids.join(', ')}`)
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(e)
    process.exit(1)
  },
)
