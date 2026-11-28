import type { ChatModelPort, ChatTool } from '@/modules/ai'

const call = async (tools: ChatTool[], name: string, input: Record<string, unknown>) => {
  const tool = tools.find((t) => t.name === name)
  return tool ? (JSON.parse(await tool.run(input)) as Record<string, unknown>) : null
}

/**
 * AI_TRANSPORT=log (dev/e2e): a scripted stand-in for "Do it with AI" that picks tools by
 * keywords: "sales", "low stock", "pending orders", "confirm #1001 #1002",
 * "stock +5 <slug>", "price <slug> 450".
 */
export const createScriptedAssistant = (): ChatModelPort => ({
  async converse({ turns, tools, onText }) {
    const text = turns.at(-1)!.text.toLowerCase()
    const done = {
      model: 'scripted',
      usage: { input: 2000, output: 120, cacheRead: 0, cacheWrite: 0 },
      refused: false,
    }
    if (text.includes('refuse')) return { ...done, refused: true }
    const say = (s: string) => (onText(s), done)
    if (text.includes('sales'))
      return (
        await call(tools, 'sales_summary', { range: 'today' }),
        say('Here are today’s sales.')
      )
    if (text.includes('low stock'))
      return (await call(tools, 'stock_alerts', {}), say('These need restocking.'))
    if (text.includes('pending orders'))
      return (await call(tools, 'find_orders', { status: 'PENDING' }), say('Your pending orders.'))
    const nos = [...text.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
    const stock = /stock ([+-]\d+) (\S+)/.exec(text)
    const price = /price (\S+) (\d+)/.exec(text)
    const r = text.startsWith('confirm')
      ? await call(tools, 'propose_order_status', { order_nos: nos, status: 'CONFIRMED', note: '' })
      : stock
        ? await call(tools, 'propose_stock_change', {
            slug: stock[2],
            delta: Number(stock[1]),
            note: 'Restock',
          })
        : price
          ? await call(tools, 'propose_price', { slug: price[1], price: Number(price[2]) })
          : await call(tools, 'find_orders', { status: null })
    if (r === null) return say('You are not allowed to change that.')
    return say(
      r.error
        ? `Sorry: ${String(r.error)}.`
        : r.proposed
          ? 'Please check and confirm below.'
          : 'Your latest orders.',
    )
  },
})
