import { describe, expect, it } from 'vitest'
import { createAiUsage, createCopy, type TextModelPort } from '@/modules/ai'
import { createAiUsageRepo } from '@/infrastructure/db/repositories/ai-usage-repo'
import { createTestDb } from '../fixtures/db'
import { seedStore } from '../fixtures/store'

const use = { input: 100, output: 20, cacheRead: 0, cacheWrite: 0 }
const answer = (text: string, refused = false): TextModelPort => ({
  write: async () => ({ text, model: 'claude-opus-5-5', usage: use, refused }),
})

const setup = async (on = true) => {
  const db = await createTestDb()
  const store = await seedStore(db)
  const usage = createAiUsage({
    repo: createAiUsageRepo(db),
    isOn: async () => on,
    imagePro: async () => false,
    budgetUsd: 50,
  })
  return { store, usage, units: async () => (await usage.report(store)).features[3]! }
}

describe('writing help (I6)', () => {
  it('writes texts and SEO fields, one writing-help unit each', async () => {
    const { store, usage, units } = await setup()
    const seen: unknown[] = []
    const text = createCopy({
      model: {
        write: async (r) => (
          seen.push(r),
          { text: ' Lovely. ', model: 'claude-opus-5-5', usage: use, refused: false }
        ),
      },
      usage,
    })
    expect(await text.write(store, { task: 'description', name: 'Rose Attar' })).toEqual({
      text: 'Lovely.',
    })
    expect(seen[0]).not.toHaveProperty('schema')
    const seo = createCopy({
      model: answer(JSON.stringify({ title: 'T'.repeat(80), description: 'Buy it' })),
      usage,
    })
    expect(await seo.write(store, { task: 'seo', name: 'Rose Attar' })).toEqual({
      fields: { title: 'T'.repeat(70), description: 'Buy it' },
    })
    expect(await units()).toMatchObject({ feature: 'copy', units: 2, inputTokens: 200 })
  })

  it('refuses empty work and declined or blank answers; refunds provider failures; stays shut when off', async () => {
    const { store, usage, units } = await setup()
    await expect(
      createCopy({ model: answer('x'), usage }).write(store, { task: 'rewrite' }),
    ).rejects.toThrow('ai.copy_empty')
    await expect(
      createCopy({ model: answer('', true), usage }).write(store, { task: 'rewrite', text: 'x' }),
    ).rejects.toThrow('ai.refused')
    await expect(
      createCopy({ model: answer('  '), usage }).write(store, { task: 'rewrite', text: 'x' }),
    ).rejects.toThrow('ai.refused')
    const down = createCopy({
      model: { write: () => Promise.reject(new Error('overloaded')) },
      usage,
    })
    await expect(down.write(store, { task: 'rewrite', text: 'x' })).rejects.toThrow('overloaded')
    // Two answered (refused ones still cost tokens), the failed call was refunded.
    expect((await units()).units).toBe(2)
    const off = await setup(false)
    await expect(
      createCopy({ model: answer('x'), usage: off.usage }).write(off.store, {
        task: 'rewrite',
        text: 'x',
      }),
    ).rejects.toThrow('ai.locked')
  })
})
