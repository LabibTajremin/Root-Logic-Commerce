import { DomainError, validate } from '@/modules/shared'
import {
  credentialSchemas,
  dueOnline,
  type PaymentCredentials,
  type PaymentProvider,
  type PaymentSettings,
} from '../domain/payments'

export type StartPayment = {
  ref: string
  amount: number
  orderNo: number
  name: string
  phone: string
  email: string | null
  /** Where the gateway sends the shopper back (and, for SSLCommerz, posts the result). */
  returnUrl: string
  /** Server-to-server notice (SSLCommerz IPN). */
  webhookUrl: string
}
export type Verified = { ref: string; ok: boolean; amount: number; providerRef: string }
/** PaymentPort: one gateway with one store's keys. */
export type Gateway = {
  /** The gateway page to send the shopper to. */
  start(p: StartPayment): Promise<string>
  /** Asks the gateway itself how the payment ended — the return URL alone proves nothing. */
  verify(q: Record<string, string>): Promise<Verified>
}
export type GatewayFactory = <P extends PaymentProvider>(
  provider: P,
  creds: PaymentCredentials[P],
  sandbox: boolean,
) => Gateway

export type PayableOrder = {
  id: string
  orderNo: number
  total: number
  deliveryCharge: number
  paidAmount: number
  payOnline: number
  shipName: string
  shipPhone: string
  customerEmail: string | null
}
export type Attempt = {
  id: string
  orderId: string
  orderNo: number
  provider: PaymentProvider
  amount: number
  status: 'started' | 'paid' | 'failed'
}
export type PaymentsRepo = {
  /** The online share of the order and the gateway that collects it. */
  setDue(storeId: string, orderId: string, amount: number, provider: PaymentProvider): Promise<void>
  addAttempt(
    storeId: string,
    a: { orderId: string; provider: PaymentProvider; ref: string; amount: number },
  ): Promise<void>
  attempt(storeId: string, ref: string): Promise<Attempt | null>
  /** C8/C9: a gift card or points paid part of the order. */
  credit(storeId: string, orderId: string, amount: number, ref: string): Promise<void>
  /** started → failed. */
  fail(storeId: string, ref: string): Promise<void>
  /**
   * started → paid and the order's paid amount, reference and status, in one transaction;
   * false when it was settled before (a webhook and the return both arrive).
   */
  settle(storeId: string, ref: string, providerRef: string): Promise<boolean>
  /** What the thank-you page needs to offer "Pay now". */
  payable(storeId: string, orderNo: number): Promise<PayableOrder | null>
  attempts(
    storeId: string,
    orderId: string,
  ): Promise<(Attempt & { providerRef: string | null; createdAt: Date })[]>
}

type Settings = (storeId: string) => Promise<PaymentSettings>

/** C11: online payment (full or advance) through bKash, Nagad or SSLCommerz. */
export const createPayments = ({
  repo,
  gateways,
  settings,
  isOn,
  open,
  seal,
  ref,
}: {
  repo: PaymentsRepo
  gateways: GatewayFactory
  settings: Settings
  /** The paid module is granted and switched on (J5). */
  isOn: (storeId: string) => Promise<boolean>
  open: (sealed: string) => string
  seal: (plain: string) => string
  ref: () => string
}) => {
  const active = async (storeId: string) => {
    const s = await settings(storeId)
    return s.provider !== 'none' && s.keys[s.provider] && (await isOn(storeId)) ? s : null
  }
  const gatewayOf = (s: PaymentSettings, provider: PaymentProvider) =>
    gateways(provider, JSON.parse(open(s.keys[provider]!)), s.sandbox)

  /** Starts (or retries) paying what is still due online. */
  const start = async (storeId: string, order: PayableOrder, origin: string) => {
    const s = await active(storeId)
    const amount = order.payOnline - order.paidAmount
    if (!s || amount <= 0) throw new DomainError('payment.nothing_due')
    const provider = s.provider as PaymentProvider
    const r = ref()
    await repo.addAttempt(storeId, { orderId: order.id, provider, ref: r, amount })
    const back = `${origin}/api/payments/${provider}/${r}`
    return gatewayOf(s, provider).start({
      ref: r,
      amount,
      orderNo: order.orderNo,
      name: order.shipName,
      phone: order.shipPhone,
      email: order.customerEmail,
      returnUrl: back,
      webhookUrl: `${back}?ipn=1`,
    })
  }

  return {
    /** What checkout offers: null when shoppers can only pay cash on delivery. */
    async offer(storeId: string) {
      const s = await active(storeId)
      return (
        s && {
          provider: s.provider as PaymentProvider,
          mode: s.mode,
          advance: s.advance,
          fixedAmount: s.fixedAmount,
        }
      )
    },
    /** Seals keys typed in admin; an empty form keeps the saved ones. */
    sealKeys(provider: PaymentProvider, input: Record<string, string>, saved: string | undefined) {
      if (Object.values(input).every((v) => !v.trim())) return saved ?? ''
      return seal(JSON.stringify(validate(credentialSchemas[provider], input)))
    },
    /**
     * After the order is placed: records what is due online and starts the payment.
     * The gateway page URL, or null when nothing is due online.
     */
    async begin(storeId: string, order: PayableOrder, payNow: boolean, origin: string) {
      const s = await active(storeId)
      // Gift cards and points (C8/C9) already paid part of it.
      const left = { total: order.total - order.paidAmount, deliveryCharge: order.deliveryCharge }
      const amount = s ? dueOnline(s, left, payNow) : 0
      if (!s || amount === 0) return null
      const provider = s.provider as PaymentProvider
      const payOnline = order.paidAmount + amount
      await repo.setDue(storeId, order.id, payOnline, provider)
      // The order stands: with the gateway down, the thank-you page offers "Pay now".
      return start(storeId, { ...order, payOnline }, origin).catch(() => null)
    },
    start,
    /** The gateway's return or webhook: verified with the gateway, settled once. */
    async confirm(storeId: string, provider: string, r: string, query: Record<string, string>) {
      const a = await repo.attempt(storeId, r)
      if (a?.provider !== provider) throw new DomainError('payment.not_found')
      if (a.status !== 'started') return { orderNo: a.orderNo, ok: a.status === 'paid' }
      const s = await settings(storeId)
      const v = await gatewayOf(s, a.provider).verify({ ...query, ref: r })
      // Someone else's successful payment, or a smaller amount, never settles this one.
      if (!v.ok || v.ref !== r || v.amount < a.amount) {
        await repo.fail(storeId, r)
        return { orderNo: a.orderNo, ok: false }
      }
      await repo.settle(storeId, r, v.providerRef)
      return { orderNo: a.orderNo, ok: true }
    },
    payable: (storeId: string, orderNo: number) => repo.payable(storeId, orderNo),
    credit: (storeId: string, orderId: string, amount: number, ref: string) =>
      repo.credit(storeId, orderId, amount, ref),
    attempts: (storeId: string, orderId: string) => repo.attempts(storeId, orderId),
  }
}

export type Payments = ReturnType<typeof createPayments>
