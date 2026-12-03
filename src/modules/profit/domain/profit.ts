import { z } from 'zod'

// G2: "will this product make money?" — the owner's numbers in, a plain verdict out.
const money = z.number().int().nonnegative().max(1_000_000_000)
const pct = z.number().min(0).max(95)

export const profitInput = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().max(60).default(''),
  /** Minor units per unit / per order. */
  cost: money,
  price: money,
  marketingPerOrder: money.default(0),
  fixedPerUnit: money.default(0),
  deliveryIncome: money.default(0),
  returnLoss: money.default(0),
  targetDelivered: z.number().int().min(1).max(1_000_000),
  cancelPct: pct.default(0),
  returnPct: pct.default(0),
  note: z.string().trim().max(300).default(''),
})
export type ProfitInput = z.input<typeof profitInput>

export const verdicts = ['loss', 'thin', 'ok', 'good', 'excellent'] as const
export type Verdict = (typeof verdicts)[number]

export const verdictOf = (margin: number): Verdict =>
  margin < 0
    ? 'loss'
    : margin < 5
      ? 'thin'
      : margin < 15
        ? 'ok'
        : margin < 25
          ? 'good'
          : 'excellent'

const round1 = (n: number) => Math.round(n * 10) / 10

/** All the numbers the owner sees, from the inputs (money in minor units, rates in %). */
export const calculateProfit = (raw: ProfitInput) => {
  const i = profitInput.parse(raw)
  const keep = (1 - i.cancelPct / 100) * (1 - i.returnPct / 100)
  // Orders to take so that, after call-cancels and returns, the target is delivered.
  const orders = Math.ceil(i.targetDelivered / keep)
  const confirmed = Math.round(orders * (1 - i.cancelPct / 100))
  const returned = Math.max(0, confirmed - i.targetDelivered)
  const d = i.targetDelivered
  const revenue = d * (i.price + i.deliveryIncome)
  const expenses = {
    goods: d * i.cost,
    marketing: orders * i.marketingPerOrder,
    fixed: d * i.fixedPerUnit,
    returns: returned * i.returnLoss,
  }
  const spent = expenses.goods + expenses.marketing + expenses.fixed + expenses.returns
  const net = revenue - spent
  const margin = revenue ? round1((net / revenue) * 100) : 0
  return {
    input: i,
    orders,
    confirmed,
    returned,
    revenue,
    expenses,
    spent,
    net,
    margin,
    roi: spent ? round1((net / spent) * 100) : 0,
    cpa: Math.round(expenses.marketing / d),
    perUnit: Math.round(net / d),
    performance: round1((d / orders) * 100),
    verdict: verdictOf(margin),
  }
}
export type ProfitResult = ReturnType<typeof calculateProfit>
