const BN = '০১২৩৪৫৬৭৮৯'

// BD mobile: 01[3-9] + 8 digits. Accepts +880 / 00880 / 880 / 0 prefixes, Bangla digits, and any
// separators people paste (spaces, dashes, dots, brackets, invisible marks).
export const normalizeBdPhone = (input: string) => {
  const digits = input
    .replace(/[০-৯]/g, (d) => String(BN.indexOf(d)))
    .replace(/[^\d+]/g, '')
    .replace(/^(\+|00)?880/, '0')
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null
}
