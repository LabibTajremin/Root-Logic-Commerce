/**
 * F11/I4: one field said aloud. Browsers hand back words like "my name is Rahim" or
 * "শূন্য এক সাত…" — keep just the name, or just the digits of the number.
 */
const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
const DIGIT_WORDS: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  শূন্য: '0',
  এক: '1',
  দুই: '2',
  তিন: '3',
  চার: '4',
  পাঁচ: '5',
  ছয়: '6',
  সাত: '7',
  আট: '8',
  নয়: '9',
}
const NAME_LEAD =
  /^(?:(?:hi|hello|my|the)\s+)*(?:full\s+)?name\s*(?:is|:)?\s+|^(?:আমার\s+)?নাম\s*(?:হলো|হল|হচ্ছে|:)?\s+/i

export const spokenName = (said: string) =>
  said
    .trim()
    .replace(NAME_LEAD, '')
    .replace(/[\s.,;।!?]+$/u, '')
    .trim()

export const spokenPhone = (said: string) =>
  said
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .split(/\s+/)
    .map((w) => DIGIT_WORDS[w.toLowerCase()] ?? w)
    .join('')
    .replace(/\D/g, '')
    .replace(/^880?(?=1)/, '0')
