import { describe, expect, it } from 'vitest'
import { firstPick, photosFor } from './photo-order'

const img = (src: string, option: string | null = null) => ({ src, color: '#000', option })
const order = (xs: { src: string }[]) => xs.map((x) => x.src).join('')

describe('photosFor', () => {
  it('puts the picked colour first only when another colour would open the page', () => {
    const colours = [img('a', 'Black'), img('b', 'Grey'), img('c')]
    expect(order(photosFor(colours, ['Grey', 'M']))).toBe('bac')
    expect(order(photosFor(colours, ['Black']))).toBe('abc')
    expect(order(photosFor(colours, ['Red']))).toBe('abc')
    expect(order(photosFor([img('main'), img('b', 'Grey')], ['Grey']))).toBe('mainb')
    expect(photosFor([], ['Grey'])).toEqual([])
  })
})

describe('firstPick', () => {
  it('opens on the first combination in stock, or the first one when all are sold out', () => {
    const [out, few, many] = [{ stock: 0 }, { stock: 1 }, { stock: 9 }]
    expect(firstPick([out, few, many])).toBe(few)
    expect(firstPick([out])).toBe(out)
    expect(firstPick([])).toBeUndefined()
  })
})
