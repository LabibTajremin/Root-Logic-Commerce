import { z } from 'zod'

const word = z.string().trim().min(1).max(40)

/** A1: up to three options (size, colour, …), each with its values in shop order. */
export const productOptions = z
  .array(z.object({ name: word, values: z.array(word).min(1).max(30) }))
  .max(3)
  .default([])
export type ProductOptions = z.output<typeof productOptions>
export type VariantOptions = Record<string, string>

const money = z.number().int().nonnegative()
export const variantInput = z
  .object({
    options: z.record(z.string(), z.string()),
    price: money,
    compareAtPrice: money.nullable(),
    costPrice: money,
    stock: z.number().int().nonnegative(),
    sku: z.string().trim().max(64).nullable(),
  })
  .refine((v) => v.compareAtPrice === null || v.compareAtPrice > v.price, {
    path: ['compareAtPrice'],
    message: 'compare-at price must be higher than price',
  })
export type VariantData = z.output<typeof variantInput>

/** The admin types options as "Size: S, M, L", one option per line. */
export const optionsFromText = (text: string): ProductOptions =>
  text.split('\n').flatMap((line) => {
    const i = line.indexOf(':')
    const name = line.slice(0, i).trim()
    const values = [
      ...new Set(
        line
          .slice(i + 1)
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ]
    return i > 0 && name && values.length > 0 ? [{ name, values }] : []
  })

export const optionsToText = (o: ProductOptions) =>
  o.map((x) => `${x.name}: ${x.values.join(', ')}`).join('\n')

export const variantLabel = (o: ProductOptions, v: VariantOptions) =>
  o.map((x) => v[x.name]).join(' / ')

/** Whatever the owner calls it: Colour, Color, রং, রঙ, কালার. */
export const colourOption = (o: ProductOptions) =>
  o.find((x) => /colou?r|রং|রঙ|কালার/i.test(x.name))

/** Adds colours to the product's colour option, or starts one named `name`. */
export const withColours = (o: ProductOptions, colours: string[], name: string): ProductOptions => {
  const old = colourOption(o)
  if (!old) return [...o, { name, values: [...new Set(colours)] }]
  return o.map((x) => (x === old ? { ...x, values: [...new Set([...x.values, ...colours])] } : x))
}

/** Without that colour; the option goes with its last colour. */
export const withoutColour = (o: ProductOptions, colour: string): ProductOptions => {
  const old = colourOption(o)
  return o
    .map((x) => (x === old ? { ...x, values: x.values.filter((v) => v !== colour) } : x))
    .filter((x) => x.values.length > 0)
}

type Row = { id?: string; options: VariantOptions; stock: number; sku?: string | null }

/**
 * Every combination of the options, in shop order. A combination the owner already
 * priced keeps its row (matched by label). When an option was added or removed, prices come
 * from the matching old rows; stock is summed when rows merge and starts at 0 when they
 * split. Anything else starts from the given defaults.
 */
export const mergeMatrix = <R extends Row>(
  o: ProductOptions,
  existing: R[],
  defaults: Omit<R, 'id' | 'options'>,
): (Omit<R, 'id'> & { id?: string })[] => {
  if (o.length === 0) return []
  const combos = o.reduce<VariantOptions[]>(
    (acc, x) => acc.flatMap((c) => x.values.map((v) => ({ ...c, [x.name]: v }))),
    [{}],
  )
  const size = (r: Row) => Object.keys(r.options).length
  const byLabel = new Map(
    existing.filter((r) => size(r) === o.length).map((r) => [variantLabel(o, r.options), r]),
  )
  return combos.map((options) => {
    const old = byLabel.get(variantLabel(o, options))
    if (old) return { ...old, options }
    const kin = existing.filter((r) => {
      const shared = Object.keys(r.options).filter((k) => k in options)
      return (
        size(r) !== o.length &&
        shared.length > 0 &&
        shared.every((k) => r.options[k] === options[k])
      )
    })
    if (!kin[0]) return { ...defaults, options } as Omit<R, 'id'>
    const merged = size(kin[0]) > o.length
    const stock = merged ? kin.reduce((n, r) => n + r.stock, 0) : 0
    return { ...kin[0], id: merged ? kin[0].id : undefined, sku: null, options, stock }
  })
}
