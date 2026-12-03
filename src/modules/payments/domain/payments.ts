import { z } from 'zod'

export const paymentProviders = ['bkash', 'nagad', 'sslcommerz'] as const
export type PaymentProvider = (typeof paymentProviders)[number]

const text = z.string().trim().min(1).max(4000)
export const credentialSchemas = {
  bkash: z.object({ appKey: text, appSecret: text, username: text, password: text }),
  // PEM keys: Nagad's public key (to encrypt to them) and the merchant's private key.
  nagad: z.object({ merchantId: text, publicKey: text, privateKey: text }),
  sslcommerz: z.object({ storeId: text, storePassword: text }),
} satisfies Record<PaymentProvider, z.ZodType>
export type PaymentCredentials = { [P in PaymentProvider]: z.infer<(typeof credentialSchemas)[P]> }

/**
 * C11: choice = the shopper picks cash on delivery or paying now; full = everything online;
 * advance = the delivery charge (or a fixed amount) now, the rest in cash on delivery.
 */
export const paymentSettingsSchema = z
  .object({
    provider: z.enum(['none', ...paymentProviders]).default('none'),
    mode: z.enum(['choice', 'full', 'advance']).default('choice'),
    advance: z.enum(['delivery', 'fixed']).default('delivery'),
    fixedAmount: z.number().int().min(0).max(10_000_000).default(0),
    sandbox: z.boolean().default(true),
    // Sealed JSON of the provider's keys (never shown back).
    keys: z
      .object({ bkash: z.string(), nagad: z.string(), sslcommerz: z.string() })
      .partial()
      .default({}),
  })
  .prefault({})
export type PaymentSettings = z.infer<typeof paymentSettingsSchema>

/** What the shopper pays online now; the rest is cash on delivery. */
export const dueOnline = (
  s: PaymentSettings,
  o: { total: number; deliveryCharge: number },
  payNow: boolean,
) => {
  if (s.provider === 'none' || (s.mode === 'choice' && !payNow)) return 0
  if (s.mode === 'advance' && !payNow)
    return Math.min(o.total, s.advance === 'delivery' ? o.deliveryCharge : s.fixedAmount)
  return o.total
}

export type PaymentChip = 'paid' | 'due' | 'unpaid'
export const paymentChip = (total: number, paid: number): PaymentChip =>
  paid >= total ? 'paid' : paid > 0 ? 'due' : 'unpaid'

/** Gateways take taka with two decimals. */
export const taka = (minor: number) => (minor / 100).toFixed(2)
/** "120.00" → 12000; garbage → NaN (and so never enough). */
export const fromTaka = (v: string | number) => Math.round(Number(v) * 100)

/** Checkout's payment choices for the mode, first one picked; "online" pays everything now. */
export const payOptions = (mode: PaymentSettings['mode']) =>
  ({
    choice: [
      { value: 'cod', key: 'payCod' },
      { value: 'online', key: 'payNow' },
    ],
    advance: [
      { value: 'advance', key: 'payAdvance' },
      { value: 'online', key: 'payAll' },
    ],
    full: [{ value: 'online', key: 'payFull' }],
  })[mode]
