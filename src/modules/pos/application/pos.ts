import { DomainError } from '@/modules/shared'
import type { PosSaleInput } from '@/modules/orders'

export type Shift = { id: string; openingCash: number; openedAt: Date }
export type ShiftSummary = {
  sales: number
  total: number
  /** Takings per payment method (cash, bKash, …). */
  byMethod: Record<string, number>
}
export type PosRepo = {
  /** One open shift per person; false when they already have one. */
  open(storeId: string, userId: string, openingCash: number): Promise<boolean>
  current(storeId: string, userId: string): Promise<Shift | null>
  summary(storeId: string, shiftId: string): Promise<ShiftSummary>
  close(storeId: string, shiftId: string, countedCash: number): Promise<void>
}

type RecordSale = (
  storeId: string,
  input: PosSaleInput,
  actorId: string | null,
) => Promise<{ id: string; orderNo: number; total: number }>

const money = (n: number) => {
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000_000) throw new DomainError('validation')
  return n
}

/** G5: counted minus expected cash, as a sign and an amount ("−৳10", "+৳0"). */
export const drawerDiff = (minor: number) => ({
  sign: minor < 0 ? '−' : '+',
  amount: Math.abs(minor),
})

/** G5: the counter — a shift with its opening cash, sales, and the count at close. */
export const createPos = ({ repo, recordSale }: { repo: PosRepo; recordSale: RecordSale }) => {
  const shift = async (storeId: string, userId: string) =>
    (await repo.current(storeId, userId)) ?? Promise.reject(new DomainError('pos.no_shift'))
  /** Expected cash in the drawer: what it opened with plus cash sales. */
  const summary = async (storeId: string, s: Shift) => {
    const t = await repo.summary(storeId, s.id)
    return {
      ...t,
      openingCash: s.openingCash,
      expectedCash: s.openingCash + (t.byMethod.cash ?? 0),
    }
  }
  return {
    current: (storeId: string, userId: string) => repo.current(storeId, userId),
    async open(storeId: string, userId: string, openingCash: number) {
      if (!(await repo.open(storeId, userId, money(openingCash))))
        throw new DomainError('pos.shift_open')
    },
    async sell(storeId: string, userId: string, input: Omit<PosSaleInput, 'shiftId'>) {
      const s = await shift(storeId, userId)
      return recordSale(storeId, { ...input, shiftId: s.id }, userId)
    },
    summary: async (storeId: string, userId: string) =>
      summary(storeId, await shift(storeId, userId)),
    async close(storeId: string, userId: string, countedCash: number) {
      const s = await shift(storeId, userId)
      const sum = await summary(storeId, s)
      await repo.close(storeId, s.id, money(countedCash))
      return { ...sum, countedCash, difference: countedCash - sum.expectedCash }
    },
  }
}

export type Pos = ReturnType<typeof createPos>
