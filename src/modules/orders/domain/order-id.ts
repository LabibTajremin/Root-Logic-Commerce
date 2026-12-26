const BN_DIGITS = '০১২৩৪৫৬৭৮৯'

/**
 * The order ID printed on the invoice: order number + a random code ("1060-7F3A9C21"). Numbers
 * run in sequence, so only the code proves the order is yours; with it no phone is needed.
 */
export const orderIdOf = (o: { orderNo: number; trackCode: string }) =>
  `${o.orderNo}-${o.trackCode}`

/** A typed order ID, or a bare order number (code null). */
export const parseOrderId = (typed: string): { orderNo: number; code: string | null } | null => {
  const m = typed
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .trim()
    .match(/^#?(\d{1,9})(?:\s*[-–]\s*([0-9a-f]{8}))?$/i)
  return m && { orderNo: Number(m[1]), code: m[2]?.toUpperCase() ?? null }
}
