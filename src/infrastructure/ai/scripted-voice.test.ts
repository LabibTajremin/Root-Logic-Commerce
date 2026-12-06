import { describe, expect, it } from 'vitest'
import { createScriptedVoice } from './scripted-voice'

describe('scripted voice model (I4 dev/e2e)', () => {
  it('reads "key value;" pairs and leaves the rest empty', async () => {
    const m = createScriptedVoice()
    const out = await m.write({
      system: '',
      prompt: '<said>name Rahim Uddin; phone 01711000123; district Dhaka</said>',
    })
    expect(JSON.parse(out.text)).toEqual({
      name: 'Rahim Uddin',
      phone: '01711000123',
      address: '',
      area: '',
      district: 'Dhaka',
    })
    expect(out.refused).toBe(false)
    expect((await m.write({ system: '', prompt: '<said>please refuse</said>' })).refused).toBe(true)
  })
})
