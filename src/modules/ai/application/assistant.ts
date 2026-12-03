import { z } from 'zod'
import { DomainError } from '@/modules/shared'
import {
  actionPermission,
  assistantRules,
  type AiActionKind,
  type AiActionPayload,
  type AssistantTable,
} from '../domain/assistant'
import { chatHistory, recentTurns } from '../domain/chat'
import type { ChatModelPort, ChatTool } from './chat'
import type { AiUsage } from './usage'

export type AdminLookups = {
  shopName(storeId: string): Promise<string>
  /** Sales for a range; money already formatted for the owner. */
  sales(
    storeId: string,
    range: 'today' | '7d' | '30d' | '12m',
  ): Promise<{ summary: [string, string | number][]; top: [string, number, string][] }>
  lowStock(storeId: string): Promise<{ name: string; stock: number }[]>
  orders(
    storeId: string,
    status: string | null,
  ): Promise<{ id: string; no: number; status: string; name: string; total: string }[]>
  orderByNo(storeId: string, no: number): Promise<{ id: string; no: number; status: string } | null>
  product(
    storeId: string,
    slug: string,
  ): Promise<{ id: string; name: string; price: number; stock: number; priceText: string } | null>
  money(storeId: string, minor: number): Promise<string>
  /** Runs a confirmed proposal through the shop's own use-case. */
  run(storeId: string, actorId: string, payload: AiActionPayload): Promise<void>
}

export type AiActionsRepo = {
  add(
    storeId: string,
    a: { kind: AiActionKind; payload: AiActionPayload; summary: string; createdBy: string },
  ): Promise<string>
  /** Pending → done in one step, so a proposal runs once however often Confirm is pressed. */
  claim(storeId: string, id: string): Promise<{ payload: AiActionPayload } | null>
  /** Back to pending when running it failed. */
  release(storeId: string, id: string): Promise<void>
  cancel(storeId: string, id: string): Promise<void>
}

export type Caller = { id: string; can(permission: string): boolean }
export type Proposal = { id: string; summary: string }

const statuses = ['CONFIRMED', 'PROCESSING', 'ON_HOLD', 'CANCELLED'] as const

/** I5: the owner's assistant. Read tools answer as tables; write tools only make proposals. */
export const createAssistant = ({
  model,
  usage,
  admin,
  actions,
  now = () => new Date(),
}: {
  model: ChatModelPort
  usage: AiUsage
  admin: AdminLookups
  actions: AiActionsRepo
  now?: () => Date
}) => ({
  async ask(storeId: string, caller: Caller, history: unknown) {
    const parsed = chatHistory.safeParse(history)
    if (!parsed.success) throw new DomainError('ai.bad_chat')
    const period = await usage.reserve(storeId, 'admin')
    const tables: AssistantTable[] = []
    const proposals: Proposal[] = []
    const json = (v: unknown) => JSON.stringify(v)
    const propose = async (kind: AiActionKind, payload: AiActionPayload, summary: string) => {
      const id = await actions.add(storeId, { kind, payload, summary, createdBy: caller.id })
      proposals.push({ id, summary })
      return json({
        proposed: summary,
        note: 'Shown to the owner to confirm; nothing changed yet.',
      })
    }
    const read: ChatTool[] = [
      {
        name: 'sales_summary',
        description: 'Orders, sales, profit and best sellers for today, 7d, 30d or 12m.',
        input: z.object({ range: z.enum(['today', '7d', '30d', '12m']) }),
        async run(i) {
          const r = await admin.sales(storeId, i.range as 'today')
          tables.push({ title: `Sales (${String(i.range)})`, head: ['', ''], rows: r.summary })
          if (r.top.length)
            tables.push({ title: 'Best sellers', head: ['Product', 'Sold', 'Sales'], rows: r.top })
          return json(r)
        },
      },
      {
        name: 'stock_alerts',
        description: 'Products at or below their low-stock level.',
        input: z.object({}),
        async run() {
          const low = await admin.lowStock(storeId)
          tables.push({
            title: 'Low stock',
            head: ['Product', 'Stock'],
            rows: low.map((p) => [p.name, p.stock]),
          })
          return json(low)
        },
      },
      {
        name: 'find_orders',
        description: 'The latest orders (up to 20), optionally with one status, e.g. PENDING.',
        input: z.object({ status: z.string().max(30).nullable() }),
        async run(i) {
          const list = await admin.orders(storeId, (i.status as string | null) ?? null)
          tables.push({
            title: 'Orders',
            head: ['No', 'Customer', 'Status', 'Total'],
            rows: list.map((o) => [`#${o.no}`, o.name, o.status, o.total]),
          })
          return json(list.map(({ id: _id, ...o }) => o))
        },
      },
    ]
    const write: (ChatTool & { kind: AiActionKind })[] = [
      {
        kind: 'order_status',
        name: 'propose_order_status',
        description: `Propose moving orders (by number) to ${statuses.join(', ')}.`,
        input: z.object({
          order_nos: z.array(z.number().int().positive()).min(1).max(50),
          status: z.enum(statuses),
          note: z.string().max(200),
        }),
        async run(i) {
          const found = await Promise.all(
            (i.order_nos as number[]).map((no) => admin.orderByNo(storeId, no)),
          )
          const orders = found.filter((o) => o !== null)
          if (orders.length === 0) return json({ error: 'no such orders' })
          const status = String(i.status)
          return propose(
            'order_status',
            {
              kind: 'order_status',
              orders: orders.map(({ id, no }) => ({ id, no })),
              status,
              note: String(i.note),
            },
            `Move ${orders.map((o) => `#${o.no}`).join(', ')} to ${status}`,
          )
        },
      },
      {
        kind: 'stock_adjust',
        name: 'propose_stock_change',
        description:
          'Propose adding (positive) or removing (negative) stock for a product by slug.',
        input: z.object({
          slug: z.string().max(80),
          delta: z.number().int(),
          note: z.string().max(200),
        }),
        async run(i) {
          const p = await admin.product(storeId, String(i.slug))
          if (!p) return json({ error: 'no such product' })
          const delta = Number(i.delta)
          return propose(
            'stock_adjust',
            {
              kind: 'stock_adjust',
              productId: p.id,
              name: p.name,
              delta,
              note: String(i.note) || 'AI assistant',
            },
            `${delta > 0 ? 'Add' : 'Remove'} ${Math.abs(delta)} ${p.name} (now ${p.stock})`,
          )
        },
      },
      {
        kind: 'price_change',
        name: 'propose_price',
        description: 'Propose a new price (in taka) for a product by slug.',
        input: z.object({ slug: z.string().max(80), price: z.number().positive() }),
        async run(i) {
          const p = await admin.product(storeId, String(i.slug))
          if (!p) return json({ error: 'no such product' })
          const to = Math.round(Number(i.price) * 100)
          return propose(
            'price_change',
            { kind: 'price_change', productId: p.id, name: p.name, from: p.price, to },
            `Price of ${p.name}: ${p.priceText} → ${await admin.money(storeId, to)}`,
          )
        },
      },
    ]
    // The caller's role decides what may even be proposed.
    const tools = [...read, ...write.filter((t) => caller.can(actionPermission[t.kind]))]
    const today = now().toISOString().slice(0, 10)
    let text = ''
    let result: Awaited<ReturnType<ChatModelPort['converse']>>
    try {
      result = await model.converse({
        rules: assistantRules(await admin.shopName(storeId), today),
        knowledge: '',
        turns: recentTurns(parsed.data),
        tools,
        onText: (d) => (text += d),
      })
    } catch (e) {
      await usage.refund(storeId, 'admin', period)
      throw e
    }
    await usage.record(storeId, 'admin', period, result.model, result.usage)
    if (result.refused) throw new DomainError('ai.refused')
    return { text: text.trim(), tables, proposals }
  },

  /** The owner's Confirm: runs the normal use-case once, checking the role again. */
  async confirm(storeId: string, caller: Caller, id: string) {
    const claimed = await actions.claim(storeId, id)
    if (!claimed) throw new DomainError('ai.action_gone')
    try {
      if (!caller.can(actionPermission[claimed.payload.kind]))
        throw new DomainError('access.denied')
      await admin.run(storeId, caller.id, claimed.payload)
    } catch (e) {
      await actions.release(storeId, id)
      throw e
    }
  },
  cancel: (storeId: string, id: string) => actions.cancel(storeId, id),
})

export type Assistant = ReturnType<typeof createAssistant>
