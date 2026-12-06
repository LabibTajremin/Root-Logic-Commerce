import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { createAiUsage, createTryOn, type ImageGenPort } from '@/modules/ai'
import { createAiUsageRepo } from '@/infrastructure/db/repositories/ai-usage-repo'
import { createVisitorTriesRepo } from '@/infrastructure/db/repositories/visitor-tries-repo'
import { products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const photo = Buffer.from('a shopper photo')
const picture = { data: Buffer.from('product'), type: 'image/webp', name: 'Kurta' }

const setup = async (gen: ImageGenPort, monthlyCap?: number) => {
  const db = await createTestDb()
  const store = await seedStore(db)
  const usage = createAiUsage({
    repo: createAiUsageRepo(db),
    isOn: async () => true,
    imagePro: async () => false,
    budgetUsd: 50,
    now: () => new Date('2026-11-28T10:00:00Z'),
  })
  if (monthlyCap !== undefined) await usage.setCap(store, 'image', monthlyCap)
  const tryOn = createTryOn({
    gen,
    usage,
    visitors: createVisitorTriesRepo(db),
    productPicture: async (_s, id) => (id === 'kurta' ? picture : null),
    clean: async (p) => {
      if (p.toString() === 'not an image') throw new Error('unsupported image format')
      return { data: p, type: 'image/jpeg' }
    },
    costUsd: 0.04,
    now: () => new Date('2026-11-28T10:00:00Z'),
  })
  const image = async () => (await usage.report(store)).features.find((f) => f.feature === 'image')!
  return { store, tryOn, image, usage }
}

const ok: ImageGenPort = { compose: async ({ product }) => product }
const ask = { productId: 'kurta', photo, consent: true }

describe('try-on (I3)', () => {
  it('asks for consent and a real photo, and needs a product picture', async () => {
    const { store, tryOn } = await setup(ok)
    await expect(tryOn.preview(store, 'v', { ...ask, consent: false })).rejects.toThrow(
      'ai.consent',
    )
    await expect(tryOn.preview(store, 'v', { ...ask, photo: null })).rejects.toThrow('ai.photo')
    await expect(
      tryOn.preview(store, 'v', { ...ask, photo: Buffer.alloc(8 * 1024 * 1024 + 1) }),
    ).rejects.toThrow('ai.photo')
    await expect(
      tryOn.preview(store, 'v', { ...ask, photo: Buffer.from('not an image') }),
    ).rejects.toThrow('ai.photo')
    await expect(tryOn.preview(store, 'v', { ...ask, productId: 'gone' })).rejects.toThrow(
      'ai.no_product_picture',
    )
  })

  it('never passes the visitor’s daily cap under concurrency and counts the cost', async () => {
    const seen: string[] = []
    const { store, tryOn, image } = await setup({
      compose: async (r) => (seen.push(r.prompt), r.product),
    })
    const tries = await Promise.allSettled(
      Array.from({ length: 6 }, () => tryOn.preview(store, 'v1', ask)),
    )
    expect(tries.filter((t) => t.status === 'fulfilled')).toHaveLength(2)
    expect(tries.find((t) => t.status === 'rejected')).toMatchObject({
      reason: { code: 'ai.visitor_cap' },
    })
    expect(seen[0]).toContain('the product "Kurta"')
    // Another visitor has their own two.
    expect(await tryOn.preview(store, 'v2', ask)).toMatchObject({
      data: picture.data,
      type: 'image/webp',
    })
    expect(await image()).toMatchObject({ units: 3, costMicros: 120_000 })
  })

  it('gives both tries back when the provider fails, and the visitor’s when the shop is out', async () => {
    const down = await setup({ compose: () => Promise.reject(new Error('provider down')) })
    await expect(down.tryOn.preview(down.store, 'v', ask)).rejects.toThrow('provider down')
    await expect(down.tryOn.preview(down.store, 'v', ask)).rejects.toThrow('provider down')
    await expect(down.tryOn.preview(down.store, 'v', ask)).rejects.toThrow('provider down')
    expect(await down.image()).toMatchObject({ units: 0, costMicros: 0 })
    const full = await setup(ok, 1)
    await full.tryOn.preview(full.store, 'v1', ask)
    await expect(full.tryOn.preview(full.store, 'v2', ask)).rejects.toThrow('ai.cap')
    // The shop's full month did not use up v2's day: with room again, v2 still has two.
    await full.usage.setCap(full.store, 'image', 3)
    await full.tryOn.preview(full.store, 'v2', ask)
    await full.tryOn.preview(full.store, 'v2', ask)
  })
})

describe('try-on wiring (I3)', () => {
  it('uses the product’s first photo, only for live products', async () => {
    const db = await createTestDb()
    const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
    const store = await seedStore(db)
    await c.plans.grant(store, 'aiImage')
    await c.features.setEnabled(store, 'aiImage', true)
    const png = await sharp({
      create: { width: 64, height: 64, channels: 3, background: '#3c6430' },
    })
      .png()
      .toBuffer()
    const [live, bare, draft] = await db
      .insert(products)
      .values(
        ['Live', 'Bare', 'Draft'].map((name, i) => ({
          storeId: store,
          name,
          slug: name.toLowerCase(),
          price: 100,
          status: i === 2 ? ('draft' as const) : ('active' as const),
        })),
      )
      .returning()
    for (const p of [live!, draft!]) {
      const m = await c.media.upload(store, 'product', png)
      await c.media.attach(store, p.id, m.id)
    }
    const out = await c.tryOn.preview(store, 'v', {
      productId: live!.id,
      photo: png,
      consent: true,
    })
    expect(out.type).toBe('image/webp')
    for (const id of [bare!.id, draft!.id, '00000000-0000-4000-8000-000000000000'])
      await expect(
        c.tryOn.preview(store, 'v', { productId: id, photo: png, consent: true }),
      ).rejects.toThrow('ai.no_product_picture')
  })
})
