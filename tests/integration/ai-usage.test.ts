import { describe, expect, it } from 'vitest'
import { createAiUsage } from '@/modules/ai'
import { createAiUsageRepo } from '@/infrastructure/db/repositories/ai-usage-repo'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const now = () => new Date('2026-11-15T10:00:00Z')
const use = { input: 1000, output: 500, cacheRead: 0, cacheWrite: 0 }

describe('AI usage & limits (I7)', () => {
  it('stays shut until the module is granted and switched on', async () => {
    const db = await createTestDb()
    const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
    const store = await seedStore(db)
    await expect(c.aiUsage.reserve(store, 'chat')).rejects.toThrow('ai.locked')
    await c.plans.grant(store, 'aiChat')
    await c.features.setEnabled(store, 'aiChat', true)
    expect(await c.aiUsage.reserve(store, 'chat')).toMatch(/^\d{4}-\d{2}$/)
    const chat = (await c.aiUsage.report(store)).features.find((f) => f.feature === 'chat')!
    expect(chat).toMatchObject({ units: 1, cap: 1000, unlocked: true, custom: false })
  })

  it('never passes the cap under concurrency, refunds, records cost and keeps stores apart', async () => {
    const db = await createTestDb()
    const [a, b] = [await seedStore(db), await seedStore(db, 'other')]
    const ai = createAiUsage({
      repo: createAiUsageRepo(db),
      isOn: async () => true,
      imagePro: async (s) => s === b,
      budgetUsd: 50,
      now,
    })
    const tries = await Promise.allSettled(Array.from({ length: 30 }, () => ai.reserve(a, 'image')))
    expect(tries.filter((t) => t.status === 'fulfilled')).toHaveLength(20)
    expect(tries.find((t) => t.status === 'rejected')).toMatchObject({
      reason: { code: 'ai.cap' },
    })
    await ai.refund(a, 'image', '2026-11')
    await ai.recordImage(a, '2026-11', 0.04)
    await ai.reserve(a, 'image')
    await expect(ai.reserve(a, 'image')).rejects.toThrow('ai.cap')
    const period = await ai.reserve(a, 'chat')
    await ai.record(a, 'chat', period, 'claude-opus-5-5', use)
    const report = await ai.report(a)
    expect(report.period).toBe('2026-11')
    expect(report.features.find((f) => f.feature === 'image')).toMatchObject({
      units: 20,
      percent: 100,
      costMicros: 40_000,
    })
    expect(report.features.find((f) => f.feature === 'chat')).toMatchObject({
      units: 1,
      inputTokens: 1000,
      outputTokens: 500,
      costMicros: 14_000,
    })
    // aiImagePro: 100 try-ons; the other store's count starts at nothing.
    expect((await ai.report(b)).features.find((f) => f.feature === 'image')).toMatchObject({
      units: 0,
      cap: 100,
    })
    // A refund never goes below zero.
    await ai.refund(b, 'image', '2026-11')
    expect((await ai.report(b)).features[1]!.units).toBe(0)
  })

  it('lets SUPER_ADMIN set or clear a cap; 0 shuts the feature', async () => {
    const db = await createTestDb()
    const store = await seedStore(db)
    const ai = createAiUsage({
      repo: createAiUsageRepo(db),
      isOn: async () => true,
      imagePro: async () => false,
      budgetUsd: 50,
      now,
    })
    await ai.setCap(store, 'copy', 0)
    await expect(ai.reserve(store, 'copy')).rejects.toThrow('ai.cap')
    await ai.setCap(store, 'copy', 2)
    await ai.setCap(store, 'copy', 1)
    await ai.reserve(store, 'copy')
    await expect(ai.reserve(store, 'copy')).rejects.toThrow('ai.cap')
    expect((await ai.report(store)).features.find((f) => f.feature === 'copy')).toMatchObject({
      cap: 1,
      custom: true,
    })
    await ai.setCap(store, 'copy', null)
    expect((await ai.report(store)).features.find((f) => f.feature === 'copy')!.cap).toBe(200)
    await expect(ai.setCap(store, 'nope', 1)).rejects.toThrow('ai.unknown_feature')
    for (const bad of [-1, 1.5, 100_001])
      await expect(ai.setCap(store, 'copy', bad)).rejects.toThrow('ai.bad_cap')
  })

  it('stops every store once the global monthly budget is spent', async () => {
    const db = await createTestDb()
    const [a, b] = [await seedStore(db), await seedStore(db, 'other')]
    const ai = createAiUsage({
      repo: createAiUsageRepo(db),
      isOn: async () => true,
      imagePro: async () => false,
      budgetUsd: 0.02,
      now,
    })
    expect(await ai.budget()).toEqual({ spentMicros: 0, budgetUsd: 0.02 })
    await ai.recordImage(a, await ai.reserve(a, 'image'), 0.02)
    await expect(ai.reserve(b, 'chat')).rejects.toThrow('ai.budget')
    expect((await ai.budget()).spentMicros).toBe(20_000)
  })
})
