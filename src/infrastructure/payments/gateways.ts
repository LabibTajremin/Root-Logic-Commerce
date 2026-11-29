import { constants, createSign, privateDecrypt, publicEncrypt } from 'node:crypto'
import { z } from 'zod'
import {
  fromTaka,
  taka,
  type Gateway,
  type GatewayFactory,
  type PaymentCredentials,
} from '@/modules/payments'

type Fetch = typeof fetch

const json = async <T>(f: Fetch, url: string, schema: z.ZodType<T>, init: RequestInit = {}) => {
  const res = await f(url, init)
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
  return schema.parse(await res.json())
}
const post = (headers: Record<string, string>, body: unknown): RequestInit => ({
  method: 'POST',
  headers: { accept: 'application/json', 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
})

// https://developer.bka.sh — tokenized checkout: grant a token, create, then execute on return.
const bkash = (c: PaymentCredentials['bkash'], sandbox: boolean, f: Fetch): Gateway => {
  const base = sandbox
    ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
    : 'https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout'
  const auth = async () => {
    const t = await json(
      f,
      `${base}/token/grant`,
      z.object({ id_token: z.string() }),
      post(
        { username: c.username, password: c.password },
        { app_key: c.appKey, app_secret: c.appSecret },
      ),
    )
    return { authorization: t.id_token, 'x-app-key': c.appKey }
  }
  return {
    async start(p) {
      const r = await json(
        f,
        `${base}/create`,
        z.object({ paymentID: z.string(), bkashURL: z.string() }),
        post(await auth(), {
          mode: '0011',
          payerReference: p.phone,
          callbackURL: p.returnUrl,
          amount: taka(p.amount),
          currency: 'BDT',
          intent: 'sale',
          merchantInvoiceNumber: p.ref,
        }),
      )
      return r.bkashURL
    },
    async verify(q) {
      const paymentID = q.paymentID ?? ''
      if (q.status !== 'success')
        return { ref: q.ref ?? '', ok: false, amount: 0, providerRef: paymentID }
      const r = await json(
        f,
        `${base}/execute`,
        z.object({
          transactionStatus: z.string(),
          amount: z.string(),
          merchantInvoiceNumber: z.string(),
          trxID: z.string(),
        }),
        post(await auth(), { paymentID }),
      )
      return {
        ref: r.merchantInvoiceNumber,
        ok: r.transactionStatus === 'Completed',
        amount: fromTaka(r.amount),
        providerRef: r.trxID,
      }
    },
  }
}

// https://developer.sslcommerz.com — hosted page, then the validation API with val_id.
const sslcommerz = (c: PaymentCredentials['sslcommerz'], sandbox: boolean, f: Fetch): Gateway => {
  const base = sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com'
  return {
    async start(p) {
      const body = new URLSearchParams({
        store_id: c.storeId,
        store_passwd: c.storePassword,
        total_amount: taka(p.amount),
        currency: 'BDT',
        tran_id: p.ref,
        success_url: p.returnUrl,
        fail_url: p.returnUrl,
        cancel_url: p.returnUrl,
        ipn_url: p.webhookUrl,
        cus_name: p.name,
        cus_email: p.email ?? 'na@example.com',
        cus_phone: p.phone,
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        shipping_method: 'NO',
        product_name: `Order ${p.orderNo}`,
        product_category: 'general',
        product_profile: 'general',
      })
      const r = await json(
        f,
        `${base}/gwprocess/v4/api.php`,
        z.object({
          status: z.string(),
          GatewayPageURL: z.string().optional(),
          failedreason: z.string().optional(),
        }),
        { method: 'POST', body },
      )
      if (r.status !== 'SUCCESS' || !r.GatewayPageURL)
        throw new Error(`sslcommerz: ${r.failedreason}`)
      return r.GatewayPageURL
    },
    async verify(q) {
      if (!q.val_id) return { ref: q.tran_id ?? '', ok: false, amount: 0, providerRef: '' }
      const u = new URL(`${base}/validator/api/validationserverAPI.php`)
      u.search = new URLSearchParams({
        val_id: q.val_id,
        store_id: c.storeId,
        store_passwd: c.storePassword,
        format: 'json',
      }).toString()
      const r = await json(
        f,
        u.toString(),
        z.object({
          status: z.string(),
          tran_id: z.string(),
          amount: z.string(),
          bank_tran_id: z.string(),
        }),
      )
      return {
        ref: r.tran_id,
        ok: r.status === 'VALID' || r.status === 'VALIDATED',
        amount: fromTaka(r.amount),
        providerRef: r.bank_tran_id,
      }
    },
  }
}

// Nagad merchant API: RSA-encrypted "sensitive data" with a SHA256 signature on each step.
const nagad = (
  c: PaymentCredentials['nagad'],
  sandbox: boolean,
  f: Fetch,
  now: () => Date,
): Gateway => {
  const base = sandbox
    ? 'https://sandbox-ssl.mynagad.com/api/dfs'
    : 'https://api.mynagad.com/api/dfs'
  const pem = (k: string, kind: 'PUBLIC' | 'PRIVATE') =>
    k.includes('BEGIN') ? k : `-----BEGIN ${kind} KEY-----\n${k}\n-----END ${kind} KEY-----`
  const seal = (o: object) =>
    publicEncrypt(
      { key: pem(c.publicKey, 'PUBLIC'), padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(JSON.stringify(o)),
    ).toString('base64')
  const sign = (o: object) =>
    createSign('SHA256').update(JSON.stringify(o)).sign(pem(c.privateKey, 'PRIVATE'), 'base64')
  const open = (s: string) =>
    JSON.parse(
      privateDecrypt(
        { key: pem(c.privateKey, 'PRIVATE'), padding: constants.RSA_PKCS1_PADDING },
        Buffer.from(s, 'base64'),
      ).toString(),
    ) as { paymentReferenceId: string; challenge: string }
  const headers = {
    'x-km-api-version': 'v-0.2.0',
    'x-km-ip-v4': '127.0.0.1',
    'x-km-client-type': 'PC_WEB',
  }
  const stamp = () =>
    new Date(now().getTime() + 6 * 3_600_000).toISOString().replace(/\D/g, '').slice(0, 14)
  return {
    async start(p) {
      const init = { merchantId: c.merchantId, datetime: stamp(), orderId: p.ref, challenge: p.ref }
      const r = await json(
        f,
        `${base}/check-out/initialize/${c.merchantId}/${p.ref}`,
        z.object({ sensitiveData: z.string() }),
        post(headers, {
          dateTime: init.datetime,
          sensitiveData: seal(init),
          signature: sign(init),
        }),
      )
      const { paymentReferenceId, challenge } = open(r.sensitiveData)
      const order = {
        merchantId: c.merchantId,
        orderId: p.ref,
        currencyCode: '050',
        amount: taka(p.amount),
        challenge,
      }
      const done = await json(
        f,
        `${base}/check-out/complete/${paymentReferenceId}`,
        z.object({ callBackUrl: z.string() }),
        post(headers, {
          sensitiveData: seal(order),
          signature: sign(order),
          merchantCallbackURL: p.returnUrl,
        }),
      )
      return done.callBackUrl
    },
    async verify(q) {
      const id = q.payment_ref_id ?? ''
      if (!id) return { ref: q.order_id ?? '', ok: false, amount: 0, providerRef: '' }
      const r = await json(
        f,
        `${base}/verify/payment/${encodeURIComponent(id)}`,
        z.object({
          status: z.string(),
          amount: z.string(),
          orderId: z.string(),
          issuerPaymentRefNo: z.string(),
        }),
        { headers },
      )
      return {
        ref: r.orderId,
        ok: r.status === 'Success',
        amount: fromTaka(r.amount),
        providerRef: r.issuerPaymentRefNo,
      }
    },
  }
}

/** Dev/e2e: no money moves; the shopper comes straight back as paid (or not, with status). */
const logged: Gateway = {
  start: async (p) => `${p.returnUrl}${p.returnUrl.includes('?') ? '&' : '?'}status=success`,
  verify: async (q) => ({
    ref: q.ref ?? '',
    ok: q.status === 'success',
    amount: Number.POSITIVE_INFINITY,
    providerRef: `LOG-${q.ref}`,
  }),
}

export const createGateways =
  ({
    mode,
    fetcher = fetch,
    now = () => new Date(),
  }: {
    mode: 'live' | 'log'
    fetcher?: Fetch
    now?: () => Date
  }): GatewayFactory =>
  (provider, creds, sandbox) => {
    if (mode === 'log') return logged
    if (provider === 'bkash') return bkash(creds as PaymentCredentials['bkash'], sandbox, fetcher)
    if (provider === 'nagad')
      return nagad(creds as PaymentCredentials['nagad'], sandbox, fetcher, now)
    return sslcommerz(creds as PaymentCredentials['sslcommerz'], sandbox, fetcher)
  }
