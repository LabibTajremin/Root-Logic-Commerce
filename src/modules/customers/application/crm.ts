import { validate } from '@/modules/shared'
import { DomainError } from '@/modules/shared'
import { followUpInput, noteInput, parseTags, returnRate, type FollowUpInput } from '../domain/crm'

export type CustomerRow = {
  id: string
  name: string
  phone: string
  tags: string[]
  orders: number
  delivered: number
  returned: number
  /** Lifetime value: what delivered orders brought in (minor units). */
  ltv: number
  lastOrderAt: Date | null
}
export type CustomerNote = { id: string; text: string; createdAt: Date }
export type FollowUp = {
  id: string
  dueOn: string
  note: string
  done: boolean
  customer: { id: string; name: string; phone: string } | null
  order: { id: string; no: number } | null
}

export type CrmRepo = {
  list(storeId: string, f: { q: string; tag: string | null }): Promise<CustomerRow[]>
  get(storeId: string, id: string): Promise<CustomerRow | null>
  setTags(storeId: string, id: string, tags: string[]): Promise<void>
  notes(storeId: string, customerId: string): Promise<CustomerNote[]>
  addNote(storeId: string, customerId: string, text: string, by: string | null): Promise<void>
  addFollowUp(
    storeId: string,
    f: {
      dueOn: string
      note: string
      customerId: string | null
      orderId: string | null
      by: string | null
    },
  ): Promise<void>
  followUps(
    storeId: string,
    f: { open: boolean; customerId?: string; orderId?: string },
  ): Promise<FollowUp[]>
  setDone(storeId: string, id: string, done: boolean): Promise<void>
  /** Open follow-ups due on or before this day (the badge). */
  dueCount(storeId: string, day: string): Promise<number>
}

/** F7 CRM + F5 follow-ups. */
export const createCrm = ({
  repo,
  now = () => new Date(),
}: {
  repo: CrmRepo
  now?: () => Date
}) => {
  const today = () => new Date(now().getTime() + 6 * 3_600_000).toISOString().slice(0, 10)
  const withRate = (r: CustomerRow) => ({ ...r, returnRate: returnRate(r.delivered, r.returned) })
  return {
    async list(storeId: string, f: { q?: string; tag?: string | null } = {}) {
      return (await repo.list(storeId, { q: (f.q ?? '').trim(), tag: f.tag || null })).map(withRate)
    },
    async get(storeId: string, id: string) {
      const c = await repo.get(storeId, id)
      if (!c) throw new DomainError('customer.not_found')
      return withRate(c)
    },
    async setTags(storeId: string, id: string, raw: string) {
      await this.get(storeId, id)
      await repo.setTags(storeId, id, parseTags(raw))
    },
    notes: (storeId: string, id: string) => repo.notes(storeId, id),
    async addNote(storeId: string, id: string, input: unknown, by: string | null) {
      const { text } = validate(noteInput, input)
      await this.get(storeId, id)
      await repo.addNote(storeId, id, text, by)
    },
    async addFollowUp(storeId: string, input: FollowUpInput, by: string | null) {
      const f = validate(followUpInput, input)
      await repo.addFollowUp(storeId, { ...f, by })
    },
    followUps: (storeId: string, f: { open: boolean; customerId?: string; orderId?: string }) =>
      repo.followUps(storeId, f),
    setDone: (storeId: string, id: string, done: boolean) => repo.setDone(storeId, id, done),
    due: (storeId: string) => repo.dueCount(storeId, today()),
    today,
  }
}

export type Crm = ReturnType<typeof createCrm>
