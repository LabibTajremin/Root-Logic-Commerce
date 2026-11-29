import { describe, expect, it } from 'vitest'
import { createProfitCalc } from '@/modules/profit'
import { createProfitRepo } from '@/infrastructure/db/repositories/profit-repo'
import { createTestDb } from '../fixtures/db'
import { seedStore } from '../fixtures/store'

const calc = (name: string, price: number) => ({ name, cost: 30000, price, targetDelivered: 10 })

describe('saved profit calculations (G2)', () => {
  it('keeps a history, opens one, compares up to three and removes', async () => {
    const db = await createTestDb()
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    const p = createProfitCalc({ repo: createProfitRepo(db) })
    const a = await p.save(store, calc('A', 20000))
    const b = await p.save(store, calc('B', 50000))
    const c = await p.save(store, calc('C', 90000))
    const d = await p.save(store, calc('D', 31000))
    await p.save(other, calc('Theirs', 1))
    await expect(p.save(store, calc('', 1))).rejects.toThrow()
    expect((await p.history(store)).map((h) => h.input.name).sort()).toEqual(['A', 'B', 'C', 'D'])
    expect((await p.get(store, a)).result.verdict).toBe('loss')
    await expect(p.get(other, a)).rejects.toThrow('profit.not_found')
    const side = await p.compare(store, [c, 'gone', a, b, d])
    expect(side.map((s) => s.input.name)).toEqual(['C', 'A', 'B'])
    await p.remove(store, a)
    expect(await p.history(store)).toHaveLength(3)
  })
})
