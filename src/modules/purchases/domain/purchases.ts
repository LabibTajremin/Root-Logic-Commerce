import { z } from 'zod'

export const supplierInput = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).default(''),
  note: z.string().trim().max(200).default(''),
})
export type SupplierInput = z.input<typeof supplierInput>

export const purchaseInput = z.object({
  supplierId: z.uuid(),
  note: z.string().trim().max(200).default(''),
  lines: z
    .array(
      z.object({
        productId: z.uuid(),
        quantity: z.number().int().min(1).max(100_000),
        unitCost: z.number().int().min(0).max(100_000_000),
      }),
    )
    .min(1)
    .max(50),
})
export type PurchaseInput = z.input<typeof purchaseInput>

export const supplierPayment = z.object({
  supplierId: z.uuid(),
  amount: z.number().int().min(1).max(1_000_000_000),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(200).default(''),
})
export type SupplierPaymentInput = z.input<typeof supplierPayment>

/** G4: the cost after a delivery — weighted by what was in stock (nothing in stock: the new cost). */
export const averageCost = (stock: number, cost: number, quantity: number, unitCost: number) =>
  stock <= 0 ? unitCost : Math.round((stock * cost + quantity * unitCost) / (stock + quantity))

export const purchaseTotal = (lines: { quantity: number; unitCost: number }[]) =>
  lines.reduce((n, l) => n + l.quantity * l.unitCost, 0)
