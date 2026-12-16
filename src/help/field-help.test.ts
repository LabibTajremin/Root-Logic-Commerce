import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import bn from './bn.json'
import en from './en.json'

const admin = 'src/app/admin'
const files = readdirSync(admin, { recursive: true, encoding: 'utf8' }).filter((f) =>
  f.endsWith('.tsx'),
)
const source = (f: string) => readFileSync(join(admin, f), 'utf8')
const ids = files.flatMap((f) =>
  [...source(f).matchAll(/(?:<FieldHint id|help)="([\w.]+)"/g)].map((m) => m[1]!),
)

/** Editor pages added in Phases 11–18; each must explain its fields (§5.9). */
const newerForms = [
  'affiliates/page.tsx',
  'ai/knowledge/page.tsx',
  'app/page.tsx',
  'auto-call/page.tsx',
  'blog/page.tsx',
  'campaigns/page.tsx',
  'combos/page.tsx',
  'coupons/page.tsx',
  'couriers/page.tsx',
  'customers/[id]/page.tsx',
  'design/page.tsx',
  'expenses/page.tsx',
  'flash-sale/page.tsx',
  'fraud/page.tsx',
  'gift-cards/page.tsx',
  'landing/[id]/page.tsx',
  'landing/page.tsx',
  'me/page.tsx',
  'office/page.tsx',
  'orders/[id]/page.tsx',
  'orders/new/page.tsx',
  'payments/page.tsx',
  'popups/page.tsx',
  'pos/page.tsx',
  'profit/page.tsx',
  'purchases/page.tsx',
  'reels/page.tsx',
  'reminders/page.tsx',
  'reviews/page.tsx',
  'staff/page.tsx',
  'store/page.tsx',
  'tracking/page.tsx',
]

describe('field help (§5.9)', () => {
  it('every field hint has help in English and Bangla', () => {
    expect(ids.length).toBeGreaterThan(100)
    for (const id of ids) {
      expect(en[id as keyof typeof en], id).toBeTruthy()
      expect(bn[id as keyof typeof bn], id).toBeTruthy()
    }
  })

  it('English and Bangla help cover the same ids', () => {
    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort())
  })

  it.each(newerForms)('%s has field hints', (f) => {
    expect(source(`(panel)/${f}`)).toMatch(/<FieldHint\b|<HintedField\b/)
  })
})
