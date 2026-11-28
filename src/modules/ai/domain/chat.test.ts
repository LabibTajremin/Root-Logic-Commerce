import { describe, expect, it } from 'vitest'
import { chatRules, recentTurns } from './chat'

const shop = { name: 'Attar House', currency: 'BDT', phone: '', whatsapp: '' }

describe('shop chat rules (I1)', () => {
  it('keeps the last turns, starting with the shopper', () => {
    const turns = Array.from({ length: 15 }, (_, i) => ({
      role: i % 2 ? ('assistant' as const) : ('user' as const),
      text: `t${i}`,
    }))
    expect(recentTurns(turns).map((t) => t.text)).toEqual(
      turns
        .slice(-12)
        .slice(1)
        .map((t) => t.text),
    )
    expect(recentTurns(turns, 3).map((t) => t.text)).toEqual(['t12', 't13', 't14'])
  })

  it('names the shop and points to a person through the channels it has', () => {
    expect(chatRules(shop)).toContain('"Attar House"')
    expect(chatRules(shop)).toContain('through its contact page')
    expect(chatRules({ ...shop, phone: '01711111111' })).toContain('on phone 01711111111.')
    expect(chatRules({ ...shop, phone: '01711111111', whatsapp: '01822222222' })).toContain(
      'on WhatsApp 01822222222 or phone 01711111111.',
    )
  })
})
