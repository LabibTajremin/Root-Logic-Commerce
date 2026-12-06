import { describe, expect, it } from 'vitest'
import { createPixelLog } from '@/infrastructure/db/repositories/pixel-log'
import { createTestDb } from '../fixtures/db'
import { seedStore } from '../fixtures/store'

describe('pixel event log (H4)', () => {
  it('counts sent and failed per Dhaka day and lists the latest failures', async () => {
    const db = await createTestDb()
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    const log = createPixelLog(db)
    await log.record(store, { platform: 'meta', event: 'Purchase', ok: true, error: null })
    await log.record(store, { platform: 'meta', event: 'Purchase', ok: true, error: null })
    await log.record(store, {
      platform: 'meta',
      event: 'Purchase',
      ok: false,
      error: 'meta answered 400',
    })
    await log.record(store, { platform: 'tiktok', event: 'Purchase', ok: true, error: null })
    await log.record(other, { platform: 'meta', event: 'Purchase', ok: false, error: 'not mine' })
    const today = new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10)
    expect(await log.report(store, new Date(Date.now() - 86_400_000))).toEqual([
      { day: today, platform: 'meta', event: 'Purchase', sent: 2, failed: 1 },
      { day: today, platform: 'tiktok', event: 'Purchase', sent: 1, failed: 0 },
    ])
    expect(await log.report(store, new Date(Date.now() + 60_000))).toEqual([])
    const errors = await log.errors(store, 10)
    expect(errors.map((e) => e.error)).toEqual(['meta answered 400'])
    expect(await log.errors(store, 0)).toEqual([])
  })
})
