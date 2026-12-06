import { z } from 'zod'
import { DomainError, validate } from '@/modules/shared'

export const affiliateInput = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).default(''),
  // Percent of the goods (after discount), e.g. 10 = 10%.
  commissionPct: z.number().min(0).max(90),
})
export type AffiliateInput = z.input<typeof affiliateInput>

export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'void'
export type AffiliateRow = {
  id: string
  name: string
  phone: string
  code: string
  commissionPct: number
  orders: number
  pending: number
  approved: number
  paid: number
}

/** H9: what an affiliate earns on an order's goods. */
export const commissionOf = (goods: number, pct: number) => Math.round((goods * pct) / 100)

export type AffiliatesRepo = {
  add(
    storeId: string,
    a: { name: string; phone: string; code: string; commissionPct: number },
  ): Promise<void>
  list(storeId: string): Promise<AffiliateRow[]>
  byCode(storeId: string, code: string): Promise<{ id: string; commissionPct: number } | null>
  /** Once per order. */
  addCommission(
    storeId: string,
    c: { affiliateId: string; orderId: string; amount: number },
  ): Promise<void>
  /** Moves an order's commission from one status to another (no-op otherwise). */
  setStatus(
    storeId: string,
    orderId: string,
    from: CommissionStatus,
    to: CommissionStatus,
  ): Promise<void>
  /** approved → paid for one affiliate; the amount paid. */
  payOut(storeId: string, affiliateId: string): Promise<number>
}

/** H9: affiliate links, commission on delivered orders, payouts. */
export const createAffiliates = ({
  repo,
  isOn,
  code,
}: {
  repo: AffiliatesRepo
  isOn: (storeId: string) => Promise<boolean>
  code: () => string
}) => ({
  async add(storeId: string, input: AffiliateInput) {
    const a = validate(affiliateInput, input)
    await repo.add(storeId, { ...a, code: code() })
  },
  list: (storeId: string) => repo.list(storeId),
  /** Checkout: an order placed through a link earns commission once delivered. */
  async attribute(storeId: string, order: { id: string; goods: number }, ref: string | undefined) {
    if (!ref || !(await isOn(storeId))) return
    const a = await repo.byCode(storeId, ref.toUpperCase())
    if (!a) return
    await repo.addCommission(storeId, {
      affiliateId: a.id,
      orderId: order.id,
      amount: commissionOf(order.goods, a.commissionPct),
    })
  },
  /** Events: delivered approves; cancelled or returned voids a pending or approved one. */
  async onStatus(storeId: string, orderId: string, status: 'delivered' | 'cancelled' | 'returned') {
    if (status === 'delivered') return repo.setStatus(storeId, orderId, 'pending', 'approved')
    await repo.setStatus(storeId, orderId, 'pending', 'void')
    await repo.setStatus(storeId, orderId, 'approved', 'void')
  },
  async payOut(storeId: string, affiliateId: string) {
    const paid = await repo.payOut(storeId, affiliateId)
    if (paid === 0) throw new DomainError('affiliate.nothing_owed')
    return paid
  },
})

export type Affiliates = ReturnType<typeof createAffiliates>
