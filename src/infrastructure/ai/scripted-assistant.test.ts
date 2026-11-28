import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { ChatTool } from '@/modules/ai'
import { createScriptedAssistant } from './scripted-assistant'

const ran: [string, unknown][] = []
const tool = (name: string, reply: unknown): ChatTool => ({
  name,
  description: name,
  input: z.object({}).passthrough(),
  run: async (i) => (ran.push([name, i]), JSON.stringify(reply)),
})
const all = [
  tool('sales_summary', {}),
  tool('stock_alerts', []),
  tool('find_orders', []),
  tool('propose_order_status', { proposed: 'Move #1' }),
  tool('propose_stock_change', { error: 'no such product' }),
  tool('propose_price', { proposed: 'Price' }),
]
const say = async (text: string, tools = all) => {
  let out = ''
  const r = await createScriptedAssistant().converse({
    rules: '',
    knowledge: '',
    turns: [{ role: 'user', text }],
    tools,
    onText: (d) => (out += d),
  })
  return { out, r }
}

describe('scripted assistant stand-in (AI_TRANSPORT=log)', () => {
  it('maps keywords to read and propose tools', async () => {
    expect((await say('sales today?')).out).toBe("Here are today's sales.")
    expect((await say('any low stock?')).out).toBe('These need restocking.')
    expect((await say('show pending orders')).out).toBe('Your pending orders.')
    expect((await say('confirm #1001 #1002')).out).toBe('Please check and confirm below.')
    expect(ran.at(-1)).toEqual([
      'propose_order_status',
      { order_nos: [1001, 1002], status: 'CONFIRMED', note: '' },
    ])
    expect((await say('stock +5 tea')).out).toBe('Sorry: no such product.')
    expect(ran.at(-1)).toEqual(['propose_stock_change', { slug: 'tea', delta: 5, note: 'Restock' }])
    expect((await say('price tea 450')).out).toBe('Please check and confirm below.')
    expect((await say('hello')).out).toBe('Your latest orders.')
    expect((await say('confirm #1', all.slice(0, 3))).out).toBe(
      'You are not allowed to change that.',
    )
    expect((await say('please refuse')).r.refused).toBe(true)
    await expect(say('provider down')).rejects.toThrow('provider down')
  })
})
