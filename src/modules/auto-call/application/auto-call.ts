import { z } from 'zod'
import { DomainError } from '@/modules/shared'

/** F10: call new orders and let the buyer press 1 to confirm or 2 to cancel. */
export const autoCallSchema = z
  .object({
    on: z.boolean().default(false),
    // What the call says; {no} and {total} are filled in.
    script: z.string().trim().max(500).default(''),
    providerUrl: z.union([z.url(), z.literal('')]).default(''),
    // Sealed API token for the provider (never shown back).
    token: z.string().default(''),
  })
  .prefault({})
export type AutoCallSettings = z.infer<typeof autoCallSchema>

export type CallStatus = 'calling' | 'confirmed' | 'cancelled' | 'no_answer' | 'failed'
export type CallRow = {
  id: string
  orderNo: number
  phone: string
  status: CallStatus
  createdAt: Date
}

/** CallPort: asks the provider to ring and read the script; the answer comes to callbackUrl. */
export type Caller = (c: { to: string; text: string; callbackUrl: string }) => Promise<void>

export type CallsRepo = {
  add(storeId: string, c: { orderId: string; phone: string; token: string }): Promise<void>
  /** A call still waiting for its answer, by the callback token. */
  waiting(token: string): Promise<{ id: string; storeId: string; orderId: string } | null>
  set(id: string, status: CallStatus, digit: string | null): Promise<void>
  recent(storeId: string, limit: number): Promise<CallRow[]>
}

const fill = (s: string, v: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m)

export const createAutoCall = ({
  repo,
  settings,
  isOn,
  caller,
  order,
  confirm,
  origin,
  token,
}: {
  repo: CallsRepo
  settings: (storeId: string) => Promise<AutoCallSettings & { defaultScript: string }>
  isOn: (storeId: string) => Promise<boolean>
  /** The provider for this shop's settings. */
  caller: (s: AutoCallSettings) => Caller
  order: (storeId: string, id: string) => Promise<{ orderNo: number; phone: string; total: string }>
  /** Moves the order when the move is allowed; false otherwise. */
  confirm: (storeId: string, id: string, to: 'CONFIRMED' | 'CANCELLED') => Promise<boolean>
  origin: (storeId: string) => Promise<string>
  token: () => string
}) => ({
  /** Event: a new order gets a call, with the module and the setting on. */
  async onPlaced(storeId: string, orderId: string) {
    const s = await settings(storeId)
    if (!s.on || !s.providerUrl || !(await isOn(storeId))) return
    const o = await order(storeId, orderId)
    const t = token()
    await repo.add(storeId, { orderId, phone: o.phone, token: t })
    const text = fill(s.script || s.defaultScript, { no: String(o.orderNo), total: o.total })
    const callbackUrl = `${await origin(storeId)}/api/calls/${t}`
    await caller(s)({ to: o.phone, text, callbackUrl }).catch(async () => {
      const w = (await repo.waiting(t))!
      await repo.set(w.id, 'failed', null)
    })
  },
  /** The provider's answer: 1 confirms, 2 cancels, anything else is no answer. */
  async result(t: string, digit: string) {
    const w = await repo.waiting(t)
    if (!w) throw new DomainError('call.not_found')
    const to = digit === '1' ? 'CONFIRMED' : digit === '2' ? 'CANCELLED' : null
    const moved = to ? await confirm(w.storeId, w.orderId, to) : false
    const status: CallStatus = !moved ? 'no_answer' : to === 'CONFIRMED' ? 'confirmed' : 'cancelled'
    await repo.set(w.id, status, digit || null)
    return status
  },
  recent: (storeId: string) => repo.recent(storeId, 30),
})

export type AutoCall = ReturnType<typeof createAutoCall>
