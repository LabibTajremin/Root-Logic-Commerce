import { describe, expect, it } from 'vitest'
import { createVoiceOrder, type TextModelPort } from '@/modules/ai'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

describe('voice order (I4)', () => {
  it('turns words into checked fields, one voice use each, refunded when the provider fails', async () => {
    const db = await createTestDb()
    const c = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    const store = await seedStore(db)
    await expect(c.voice.extract(store, 'name Asha')).rejects.toThrow('ai.locked')
    await c.plans.grant(store, 'aiVoice')
    await c.features.setEnabled(store, 'aiVoice', true)
    expect(
      await c.voice.extract(
        store,
        'name Asha Akter; phone +8801711000123; address House 5, Road 2; area Mirpur; district dhaka',
      ),
    ).toEqual({
      name: 'Asha Akter',
      phone: '01711000123',
      address: 'House 5, Road 2',
      area: 'Mirpur',
      district: 'Dhaka',
    })
    expect(await c.voice.extract(store, 'phone 123; district ঢাকা')).toMatchObject({
      phone: '',
      district: 'Dhaka',
    })
    expect(await c.voice.extract(store, 'district Atlantis')).toMatchObject({ district: '' })
    await expect(c.voice.extract(store, '   ')).rejects.toThrow('ai.voice_empty')
    await expect(c.voice.extract(store, 'refuse')).rejects.toThrow('ai.refused')

    let fail = true
    const model: TextModelPort = {
      write: async () => {
        if (fail) throw new Error('down')
        return {
          model: 'm',
          refused: false,
          usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
          text: JSON.stringify({ name: '', phone: '', address: '', area: '', district: '' }),
        }
      },
    }
    const v = createVoiceOrder({ model, usage: c.aiUsage })
    await expect(v.extract(store, 'x')).rejects.toThrow('down')
    fail = false
    expect(await v.extract(store, 'x')).toEqual({
      name: '',
      phone: '',
      address: '',
      area: '',
      district: '',
    })
    const used = (await c.aiUsage.report(store)).features.find((u) => u.feature === 'voice')!
    expect(used.units).toBe(5)
  })
})
