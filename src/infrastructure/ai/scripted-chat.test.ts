import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { ChatTool } from '@/modules/ai'
import { createScriptedChat } from './scripted-chat'

const tool = (name: string, reply: (i: Record<string, unknown>) => unknown): ChatTool => ({
  name,
  description: name,
  input: z.object({}).passthrough(),
  run: async (i) => JSON.stringify(reply(i)),
})

const say = async (
  text: string,
  o: {
    found?: unknown[]
    added?: boolean
    knowledge?: string
    order?: unknown
    first?: boolean
  } = {},
) => {
  const out: string[] = []
  const r = await createScriptedChat().converse({
    rules: '',
    knowledge: o.knowledge ?? '',
    turns: [
      ...(o.first
        ? []
        : [
            { role: 'user' as const, text: 'hi' },
            { role: 'assistant' as const, text: 'hello' },
          ]),
      { role: 'user', text },
    ],
    tools: [
      tool('get_delivery_info', () => ({ zones: [{ label: 'Inside Dhaka', charge: '৳60' }] })),
      tool('track_order', () => o.order ?? { error: 'none' }),
      tool('start_order', () => ({ ok: true })),
      tool('search_products', () => o.found ?? []),
      tool('add_to_cart', () => (o.added ? { added: true } : { error: 'size' })),
      tool('prepare_order', (i) => (o.order ? { total: '৳360', got: i } : { error: 'validation' })),
    ],
    onText: (d) => out.push(d),
  })
  return { text: out.join(''), r }
}

const rose = [{ slug: 'rose', name: 'Rose Attar' }]

describe('scripted chat stand-in (AI_TRANSPORT=log)', () => {
  it('picks tools by keywords and streams a reply', async () => {
    expect((await say('Delivery charge?')).text).toBe('Delivery: Inside Dhaka ৳60.')
    expect(
      (await say('order #1001 phone 01712345678', { order: { status: 'PENDING' } })).text,
    ).toBe('Your order is PENDING.')
    expect((await say('order #1001 phone 01712345678')).text).toBe('I could not find that order.')
    expect((await say('go to checkout')).text).toContain('checkout')
    expect(
      (
        await say('what about returns?', {
          knowledge: '<document title="R">\nWithin 7 days.\n</document>',
        })
      ).text,
    ).toBe('From the shop: Within 7 days.')
    expect((await say('rose?', { found: rose })).text).toBe('I found Rose Attar.')
    expect((await say('rose?')).text).toBe('Sorry, I could not find that in this shop.')
    expect((await say('add rose', { found: rose, added: true })).text).toBe(
      'Added Rose Attar to your cart.',
    )
    expect((await say('add rose', { found: rose })).text).toBe(
      'Please choose a size for Rose Attar.',
    )
    expect((await say('returns?', { first: true })).r.usage.cacheRead).toBe(0)
    expect(
      (await say('order name=Rahim; phone=01712345678; zone=inside-dhaka', { order: {} })).text,
    ).toBe('Here is your order: ৳360. Tap Confirm to place it.')
    expect((await say('order name=Rahim')).text).toBe('Sorry: validation.')
    const refused = await say('please refuse')
    expect(refused.r).toMatchObject({ refused: true, usage: { cacheRead: 1000 } })
  })
})
