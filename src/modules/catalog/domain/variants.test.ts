import { describe, expect, it } from 'vitest'
import {
  colourOption,
  mergeMatrix,
  optionsFromText,
  optionsToText,
  productOptions,
  variantInput,
  variantLabel,
  withColours,
  withoutColour,
} from './variants'

describe('product options and variants (A1)', () => {
  it('reads "Name: a, b" lines, drops empty or duplicate values and nameless lines', () => {
    const o = optionsFromText('Size: S, M, , M ,L\n\n Colour : Red,Blue\nno values:\n: x')
    expect(o).toEqual([
      { name: 'Size', values: ['S', 'M', 'L'] },
      { name: 'Colour', values: ['Red', 'Blue'] },
    ])
    expect(optionsFromText(optionsToText(o))).toEqual(o)
    expect(productOptions.parse(undefined)).toEqual([])
    expect(
      productOptions.safeParse([
        { name: 'A', values: ['x'] },
        ...Array(3).fill({ name: 'B', values: ['y'] }),
      ]).success,
    ).toBe(false)
  })

  it('labels a variant in option order', () => {
    const o = optionsFromText('Size: S, M\nColour: Red')
    expect(variantLabel(o, { Colour: 'Red', Size: 'M' })).toBe('M / Red')
  })

  it('builds every combination, keeping rows the owner already priced', () => {
    const o = optionsFromText('Size: S, M\nColour: Red, Blue')
    const kept = { id: 'v1', options: { Size: 'M', Colour: 'Blue' }, price: 900, stock: 4 }
    const rows = mergeMatrix(
      o,
      [kept, { id: 'gone', options: { Size: 'XL', Colour: 'Red' }, price: 1, stock: 1 }],
      {
        price: 500,
        stock: 0,
      },
    )
    expect(rows.map((r) => [variantLabel(o, r.options), r.id ?? null, r.price])).toEqual([
      ['S / Red', null, 500],
      ['S / Blue', null, 500],
      ['M / Red', null, 500],
      ['M / Blue', 'v1', 900],
    ])
    expect(mergeMatrix([], [kept], { price: 1, stock: 0 })).toEqual([])
  })

  it('validates a variant price row', () => {
    const ok = {
      options: { Size: 'S' },
      price: 500,
      compareAtPrice: null,
      costPrice: 0,
      stock: 2,
      sku: null,
    }
    expect(variantInput.parse(ok)).toEqual(ok)
    expect(variantInput.safeParse({ ...ok, compareAtPrice: 400 }).success).toBe(false)
    expect(variantInput.safeParse({ ...ok, stock: -1 }).success).toBe(false)
  })

  it('finds the colour option by any of its names, adds colours to it and takes them out', () => {
    const size = optionsFromText('Size: S, M')
    for (const name of ['Colour', 'Color', 'রং', 'কালার'])
      expect(colourOption([...size, { name, values: ['x'] }])?.name).toBe(name)
    const one = withColours(size, ['Black', 'Black'], 'Colour')
    expect(optionsToText(one)).toBe('Size: S, M\nColour: Black')
    const two = withColours(one, ['Grey', 'Black'], 'ignored')
    expect(optionsToText(two)).toBe('Size: S, M\nColour: Black, Grey')
    expect(withoutColour(two, 'Grey')).toEqual(one)
    expect(withoutColour(one, 'Black')).toEqual(size)
  })

  it('an option added or removed keeps the old prices; merged rows add up their stock', () => {
    const size = optionsFromText('Size: S, M')
    const both = withColours(size, ['Black', 'Grey'], 'Colour')
    const base = { price: 1, stock: 0, sku: null as string | null }
    const sizes: ({ id: string; options: Record<string, string> } & typeof base)[] = [
      { id: 's', options: { Size: 'S' }, price: 500, stock: 4, sku: 'S-1' },
      { id: 'm', options: { Size: 'M' }, price: 700, stock: 2, sku: 'M-1' },
    ]
    const split = mergeMatrix(both, sizes, base)
    expect(
      split.map((r) => [variantLabel(both, r.options), r.id, r.price, r.stock, r.sku]),
    ).toEqual([
      ['S / Black', undefined, 500, 0, null],
      ['S / Grey', undefined, 500, 0, null],
      ['M / Black', undefined, 700, 0, null],
      ['M / Grey', undefined, 700, 0, null],
    ])
    const stocked = split.map((r, i) => ({ ...r, id: `v${i}`, stock: i + 1 }))
    expect(mergeMatrix(size, stocked, base).map((r) => [r.price, r.stock])).toEqual([
      [500, 3],
      [700, 7],
    ])
  })
})
