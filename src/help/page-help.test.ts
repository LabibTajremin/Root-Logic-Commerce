import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { translate } from '@/i18n'
import bn from './bn.json'
import en from './en.json'

const admin = 'src/app/admin'
const ids = readdirSync(admin, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .flatMap((f) =>
    [...readFileSync(join(admin, f), 'utf8').matchAll(/<PageTitle id="([\w.]+)"/g)].map(
      (m) => m[1]!,
    ),
  )

describe('page help (§5.9)', () => {
  it('every admin page title has a title and help in English and Bangla', () => {
    expect(ids.length).toBeGreaterThan(50)
    for (const id of ids) {
      expect(en, id).toHaveProperty([`page.${id}`])
      expect(bn, id).toHaveProperty([`page.${id}`])
      expect(translate('en', `${id}.title`), id).not.toBe(`${id}.title`)
      expect(translate('bn', `${id}.title`), id).not.toBe(`${id}.title`)
    }
  })
})
