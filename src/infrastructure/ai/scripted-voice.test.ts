import { describe, expect, it } from 'vitest'
import { createScriptedVoice, readSpeech } from './scripted-voice'

describe('offline voice reader (I4, AI_TRANSPORT=log)', () => {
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

  it('understands natural English speech', () => {
    expect(
      readSpeech(
        'My name is Karim Ahmed, my phone number is 01711 223 344, address House 12, Road 5, area Dhanmondi, district Dhaka.',
      ),
    ).toEqual({
      name: 'Karim Ahmed',
      phone: '01711223344',
      address: 'House 12, Road 5',
      area: 'Dhanmondi',
      district: 'Dhaka',
    })
  })

  it('understands Bangla speech with Bangla digits and a district named anywhere', () => {
    expect(
      readSpeech(
        'আমার নাম রহিম উদ্দিন। ফোন ০১৮১২৩৪৫৬৭৮। ঠিকানা হলো বাসা ৫, রোড ২। থানা মিরপুর। ঢাকা জেলা',
      ),
    ).toEqual({
      name: 'রহিম উদ্দিন',
      phone: '01812345678',
      address: 'বাসা 5, রোড 2',
      area: 'মিরপুর',
      district: 'Dhaka',
    })
    expect(readSpeech('+880 1711 000123 Sylhet')).toMatchObject({
      phone: '01711000123',
      district: 'Sylhet',
      name: '',
    })
    expect(readSpeech('nothing useful')).toMatchObject({ phone: '', district: '' })
    // The first value said wins; a keyword with nothing after it is skipped.
    expect(readSpeech('name name Rafi, name Sami')).toMatchObject({ name: 'Rafi' })
  })
})
