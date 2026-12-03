import type { PaymentProvider } from '@/modules/payments'

/** C11: the keys each gateway's merchant panel gives the owner. */
export const keyFields: Record<PaymentProvider, string[]> = {
  bkash: ['appKey', 'appSecret', 'username', 'password'],
  nagad: ['merchantId', 'publicKey', 'privateKey'],
  sslcommerz: ['storeId', 'storePassword'],
}
