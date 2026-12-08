import type { TextModelPort } from '@/modules/ai'
import { bdDistricts } from '@/modules/orders'

/**
 * AI_TRANSPORT=log for I4: an offline, rule-based reader of what the shopper said (Bangla or
 * English), so voice checkout works without an AI provider. It reads keyword-led phrases
 * ("my name is …", "আমার নাম …", "ফোন …", "থানা …"), any 11-digit 01… number, and any district
 * name mentioned anywhere.
 */
const KEYS: [field: string, words: string[]][] = [
  ['name', ['my name is', 'name is', 'name', 'আমার নাম', 'নাম']],
  // Only marks where the name ends; the number itself is found by its shape below.
  [
    'phone',
    [
      'phone number',
      'mobile number',
      'phone',
      'mobile',
      'ফোন নম্বর',
      'মোবাইল নম্বর',
      'ফোন',
      'মোবাইল',
    ],
  ],
  ['address', ['address', 'ঠিকানা']],
  ['area', ['area', 'thana', 'upazila', 'এলাকা', 'থানা', 'উপজেলা']],
  ['district', ['district', 'জেলা']],
]
// Little words that join a keyword to its value ("is", "হলো").
const FILLER = /^(?:is|are|:|-|হলো|হল|হচ্ছে|হলোঃ|টা|টি)\s+/i
const BN_DIGITS = '০১২৩৪৫৬৭৮৯'

const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const readSpeech = (raw: string) => {
  const said = toAscii(raw)
  const out: Record<string, string> = { name: '', phone: '', address: '', area: '', district: '' }
  // Longest keywords first so "my name is" wins over "name".
  const all = KEYS.flatMap(([f, ws]) => ws.map((w) => [f, w] as const)).sort(
    (a, b) => b[1].length - a[1].length,
  )
  const re = new RegExp(
    `(?<![\\p{L}\\p{M}])(${all.map(([, w]) => escape(w)).join('|')})(?![\\p{L}\\p{M}])`,
    'giu',
  )
  const hits = [...said.matchAll(re)]
  hits.forEach((m, i) => {
    const field = all.find(([, w]) => w.toLowerCase() === m[1]!.toLowerCase())![0]
    const end = hits[i + 1]?.index ?? said.length
    const value = said
      .slice(m.index + m[0].length, end)
      .replace(/^[\s,;:।.-]+/, '')
      .replace(FILLER, '')
      // An address keeps its commas ("House 12, Road 5"); other values end at one.
      .split(field === 'address' ? /[;।]/ : /[,;।]/)[0]!
      .replace(/[\s.,]+$/, '')
      .trim()
    if (value && !out[field]) out[field] = value
  })
  // A spoken number comes in groups ("01711 000 123"): join the digits back up.
  const phone = /(?:\+?88)?0\s*1(?:[\s-]*\d){9}/.exec(said)
  out.phone = phone ? phone[0].replace(/\D/g, '').replace(/^88/, '') : ''
  // The value said after "district" first, else a district named anywhere.
  const find = (text: string) =>
    bdDistricts.find((d) => text.toLowerCase().includes(d.en.toLowerCase()) || text.includes(d.bn))
  out.district = (find(out.district!) ?? find(said))?.en ?? ''
  return out
}

export const createScriptedVoice = (): TextModelPort => ({
  async write({ prompt }) {
    const said = /<said>([\s\S]*)<\/said>/.exec(prompt)![1]!
    return {
      model: 'scripted',
      refused: said.includes('refuse'),
      usage: { input: 200, output: 40, cacheRead: 0, cacheWrite: 0 },
      text: JSON.stringify(readSpeech(said)),
    }
  },
})
