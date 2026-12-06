import { pickStaff, rate, type AutoAssign } from '../domain/assign'

export type AssignKind = 'order' | 'draft'

export type StaffRow = {
  userId: string
  orders: number
  open: number
  confirmed: number
  shipped: number
  delivered: number
  returned: number
  cancelled: number
  /** Minor units of delivered orders. */
  deliveredValue: number
}

export type AssignRepo = {
  /** Who has this (order id, or the draft's phone), if anyone. */
  current(storeId: string, kind: AssignKind, ref: string): Promise<string | null>
  set(
    storeId: string,
    a: { kind: AssignKind; ref: string; phone: string; userId: string; day: string },
  ): Promise<void>
  /** The staff member who last had this phone. */
  lastFor(storeId: string, phone: string): Promise<string | null>
  /** Assignments per staff member on one day. */
  countsOn(storeId: string, day: string): Promise<Map<string, number>>
  report(storeId: string, r: { start: Date; end: Date }): Promise<StaffRow[]>
  /** Order ids → assignee, for order lists. */
  assignees(storeId: string, orderIds: string[]): Promise<Map<string, string>>
}

/** F6: assigns new and incomplete orders to ticked staff; the staff report. */
export const createAssign = ({
  repo,
  rule,
  isOn,
  now = () => new Date(),
}: {
  repo: AssignRepo
  rule: (storeId: string) => Promise<AutoAssign>
  /** The paid module is granted and switched on (J5). */
  isOn: (storeId: string) => Promise<boolean>
  now?: () => Date
}) => {
  const today = () => new Date(now().getTime() + 6 * 3_600_000).toISOString().slice(0, 10)
  const auto = async (storeId: string, kind: AssignKind, ref: string, phone: string) => {
    const r = await rule(storeId)
    if (!(kind === 'order' ? r.orders : r.drafts) || !(await isOn(storeId))) return null
    if (await repo.current(storeId, kind, ref)) return null
    const day = today()
    const who = pickStaff(r, await repo.countsOn(storeId, day), await repo.lastFor(storeId, phone))
    if (who) await repo.set(storeId, { kind, ref, phone, userId: who, day })
    return who
  }
  return {
    today,
    /** A new web order; orders already paid online need no follow-up call. */
    onOrder: (storeId: string, o: { id: string; phone: string; paid: boolean }) =>
      o.paid ? Promise.resolve(null) : auto(storeId, 'order', o.id, o.phone),
    onDraft: (storeId: string, phone: string) => auto(storeId, 'draft', phone, phone),
    /** The owner reassigns by hand. */
    set: (storeId: string, kind: AssignKind, ref: string, phone: string, userId: string) =>
      repo.set(storeId, { kind, ref, phone, userId, day: today() }),
    current: (storeId: string, kind: AssignKind, ref: string) => repo.current(storeId, kind, ref),
    todaySoFar: (storeId: string) => repo.countsOn(storeId, today()),
    assignees: (storeId: string, orderIds: string[]) => repo.assignees(storeId, orderIds),
    async report(storeId: string, r: { start: Date; end: Date }) {
      return (await repo.report(storeId, r)).map((s) => ({
        ...s,
        confirmRate: rate(s.orders - s.open - s.cancelled, s.orders),
        deliverySuccess: rate(s.delivered, s.delivered + s.returned),
      }))
    },
  }
}

export type Assign = ReturnType<typeof createAssign>
