import { constants, generateKeyPairSync, privateDecrypt, publicEncrypt } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createGateways } from './gateways'

type Call = { url: string; init: RequestInit }
const fake = (answers: unknown[], status = 200) => {
  const calls: Call[] = []
  const fetcher = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(answers.shift()), { status })
  }) as typeof fetch
  return { calls, fetcher }
}
const body = (c: Call) => JSON.parse(String(c.init.body)) as Record<string, string>
const start = {
  ref: 'r1',
  amount: 12050,
  orderNo: 1001,
  name: 'Asha',
  phone: '01711000000',
  email: null,
  returnUrl: 'https://shop.test/api/payments/x/r1',
  webhookUrl: 'https://shop.test/api/payments/x/r1?ipn=1',
}

describe('payment gateways (C11)', () => {
  it('bKash: grant, create, execute', async () => {
    const { calls, fetcher } = fake([
      { id_token: 't1' },
      { paymentID: 'P1', bkashURL: 'https://pay.bka.sh/P1' },
      { id_token: 't2' },
      {
        transactionStatus: 'Completed',
        amount: '120.50',
        merchantInvoiceNumber: 'r1',
        trxID: 'TRX',
      },
    ])
    const g = createGateways({ mode: 'live', fetcher })(
      'bkash',
      { appKey: 'k', appSecret: 's', username: 'u', password: 'p' },
      true,
    )
    expect(await g.start(start)).toBe('https://pay.bka.sh/P1')
    expect(calls[0]!.url).toBe(
      'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout/token/grant',
    )
    expect(body(calls[1]!)).toMatchObject({
      amount: '120.50',
      merchantInvoiceNumber: 'r1',
      callbackURL: start.returnUrl,
    })
    expect(calls[1]!.init.headers).toMatchObject({ authorization: 't1', 'x-app-key': 'k' })
    expect(await g.verify({ ref: 'r1', paymentID: 'P1', status: 'success' })).toEqual({
      ref: 'r1',
      ok: true,
      amount: 12050,
      providerRef: 'TRX',
    })
    expect(await g.verify({ ref: 'r1', status: 'cancel' })).toEqual({
      ref: 'r1',
      ok: false,
      amount: 0,
      providerRef: '',
    })
    expect(await g.verify({ status: 'failure' })).toMatchObject({ ref: '', ok: false })
    const live = createGateways({
      mode: 'live',
      fetcher: fake([{ id_token: 't' }, { nope: 1 }]).fetcher,
    })('bkash', { appKey: 'k', appSecret: 's', username: 'u', password: 'p' }, false)
    await expect(live.start(start)).rejects.toThrow()
  })

  it('SSLCommerz: session, then the validation API', async () => {
    const { calls, fetcher } = fake([
      { status: 'SUCCESS', GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/1' },
      { status: 'VALID', tran_id: 'r1', amount: '120.50', bank_tran_id: 'B1' },
      { status: 'VALIDATED', tran_id: 'r1', amount: '120.50', bank_tran_id: 'B2' },
      { status: 'INVALID_TRANSACTION', tran_id: 'r1', amount: '0', bank_tran_id: '' },
      { status: 'FAILED', failedreason: 'bad store' },
      { status: 'SUCCESS' },
    ])
    const g = createGateways({ mode: 'live', fetcher })(
      'sslcommerz',
      { storeId: 's', storePassword: 'p' },
      true,
    )
    expect(await g.start({ ...start, email: 'a@x.test' })).toBe(
      'https://sandbox.sslcommerz.com/pay/1',
    )
    const form = calls[0]!.init.body as URLSearchParams
    expect(form.get('total_amount')).toBe('120.50')
    expect(form.get('cus_email')).toBe('a@x.test')
    expect(form.get('ipn_url')).toBe(start.webhookUrl)
    expect(await g.verify({ ref: 'r1', val_id: 'V1' })).toEqual({
      ref: 'r1',
      ok: true,
      amount: 12050,
      providerRef: 'B1',
    })
    expect(calls[1]!.url).toContain('validationserverAPI.php?val_id=V1&store_id=s')
    expect(await g.verify({ ref: 'r1', val_id: 'V1' })).toMatchObject({
      ok: true,
      providerRef: 'B2',
    })
    expect(await g.verify({ ref: 'r1', val_id: 'V1' })).toMatchObject({ ok: false })
    expect(await g.verify({ tran_id: 'r1' })).toMatchObject({ ok: false, ref: 'r1' })
    expect(await g.verify({})).toMatchObject({ ok: false, ref: '' })
    await expect(g.start(start)).rejects.toThrow('sslcommerz: bad store')
    await expect(g.start(start)).rejects.toThrow('sslcommerz: undefined')
    const live = createGateways({ mode: 'live', fetcher: fake([{}], 500).fetcher })(
      'sslcommerz',
      { storeId: 's', storePassword: 'p' },
      false,
    )
    await expect(live.start(start)).rejects.toThrow('securepay.sslcommerz.com answered 500')
  })

  it('Nagad: encrypted initialize and complete, then verify', async () => {
    const nagad = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const merchant = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const pem = (k: { export(o: object): string | Buffer }, type: 'spki' | 'pkcs8') =>
      String(k.export({ type, format: 'pem' }))
    const bare = (p: string) => p.replace(/-----[^-]+-----|\s/g, '')
    const toMerchant = publicEncrypt(
      { key: pem(merchant.publicKey, 'spki'), padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(JSON.stringify({ paymentReferenceId: 'PR1', challenge: 'ch' })),
    ).toString('base64')
    const { calls, fetcher } = fake([
      { sensitiveData: toMerchant },
      { callBackUrl: 'https://nagad.test/pay/PR1' },
      { status: 'Success', amount: '120.50', orderId: 'r1', issuerPaymentRefNo: 'N1' },
    ])
    const creds = {
      merchantId: 'M1',
      publicKey: bare(pem(nagad.publicKey, 'spki')),
      privateKey: pem(merchant.privateKey, 'pkcs8'),
    }
    const g = createGateways({
      mode: 'live',
      fetcher,
      now: () => new Date('2026-11-20T10:00:00Z'),
    })('nagad', creds, true)
    expect(await g.start(start)).toBe('https://nagad.test/pay/PR1')
    expect(calls[0]!.url).toBe('https://sandbox-ssl.mynagad.com/api/dfs/check-out/initialize/M1/r1')
    const init = body(calls[0]!)
    expect(init.dateTime).toBe('20261120160000')
    const opened = (s: string) =>
      JSON.parse(
        privateDecrypt(
          { key: pem(nagad.privateKey, 'pkcs8'), padding: constants.RSA_PKCS1_PADDING },
          Buffer.from(s, 'base64'),
        ).toString(),
      ) as Record<string, string>
    expect(opened(init.sensitiveData!)).toMatchObject({ merchantId: 'M1', orderId: 'r1' })
    expect(opened(body(calls[1]!).sensitiveData!)).toMatchObject({
      amount: '120.50',
      challenge: 'ch',
    })
    expect(calls[1]!.url).toContain('/check-out/complete/PR1')
    expect(await g.verify({ ref: 'r1', payment_ref_id: 'PR1', status: 'Success' })).toEqual({
      ref: 'r1',
      ok: true,
      amount: 12050,
      providerRef: 'N1',
    })
    expect(await g.verify({ order_id: 'r1' })).toMatchObject({ ok: false, ref: 'r1' })
    expect(await g.verify({})).toMatchObject({ ok: false, ref: '' })
    // Live, and without a clock: the real time stamps the request.
    const live = createGateways({ mode: 'live', fetcher: fake([{}], 403).fetcher })(
      'nagad',
      creds,
      false,
    )
    await expect(live.start(start)).rejects.toThrow('api.mynagad.com answered 403')
  })

  it('log mode: no money moves, the return says how it went', async () => {
    const g = createGateways({ mode: 'log' })(
      'bkash',
      { appKey: '', appSecret: '', username: '', password: '' },
      true,
    )
    expect(await g.start(start)).toBe(`${start.returnUrl}?status=success`)
    expect(await g.start({ ...start, returnUrl: 'https://x.test/?a=1' })).toBe(
      'https://x.test/?a=1&status=success',
    )
    expect(await g.verify({ ref: 'r1', status: 'success' })).toEqual({
      ref: 'r1',
      ok: true,
      amount: Number.POSITIVE_INFINITY,
      providerRef: 'LOG-r1',
    })
    expect(await g.verify({})).toMatchObject({ ref: '', ok: false })
  })
})
