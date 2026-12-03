import { DomainError, validate } from '@/modules/shared'
import {
  purchaseInput,
  purchaseTotal,
  supplierInput,
  supplierPayment,
  type PurchaseInput,
  type SupplierInput,
  type SupplierPaymentInput,
} from '../domain/purchases'

export type PurchaseStatus = 'ordered' | 'received' | 'cancelled'
export type Supplier = { id: string; name: string; phone: string; note: string; due: number }
export type PurchaseOrder = {
  id: string
  no: number
  supplier: string
  status: PurchaseStatus
  total: number
  note: string
  createdAt: Date
  lines: { product: string; quantity: number; unitCost: number }[]
}

export type PurchasesRepo = {
  addSupplier(storeId: string, s: { name: string; phone: string; note: string }): Promise<string>
  /** With what is owed: received orders minus payments. */
  suppliers(storeId: string): Promise<Supplier[]>
  isSupplier(storeId: string, id: string): Promise<boolean>
  /** Products a purchase can stock: this store's, without variants (variant stock is per variant). */
  stockable(storeId: string, productIds: string[]): Promise<string[]>
  create(
    storeId: string,
    p: {
      supplierId: string
      note: string
      total: number
      lines: { productId: string; quantity: number; unitCost: number }[]
    },
  ): Promise<number>
  list(storeId: string): Promise<PurchaseOrder[]>
  /**
   * ordered → received in one transaction: stock in per line and the product's cost set to the
   * weighted average; false when it was not an open order.
   */
  receive(storeId: string, id: string, actorId: string | null): Promise<boolean>
  cancel(storeId: string, id: string): Promise<boolean>
  pay(
    storeId: string,
    p: { supplierId: string; amount: number; paidOn: string; note: string },
  ): Promise<void>
}

/** G4: suppliers, purchase orders that stock in on receipt, and what is owed. */
export const createPurchases = ({
  repo,
  now = () => new Date(),
}: {
  repo: PurchasesRepo
  now?: () => Date
}) => {
  const supplier = async (storeId: string, id: string) => {
    if (!(await repo.isSupplier(storeId, id))) throw new DomainError('purchase.supplier')
  }
  return {
    /** Today in Bangladesh, for the payment date. */
    today: () => new Date(now().getTime() + 6 * 3_600_000).toISOString().slice(0, 10),
    addSupplier: async (storeId: string, input: SupplierInput) =>
      repo.addSupplier(storeId, validate(supplierInput, input)),
    suppliers: (storeId: string) => repo.suppliers(storeId),
    async order(storeId: string, input: PurchaseInput) {
      const p = validate(purchaseInput, input)
      await supplier(storeId, p.supplierId)
      const ok = new Set(
        await repo.stockable(
          storeId,
          p.lines.map((l) => l.productId),
        ),
      )
      if (p.lines.some((l) => !ok.has(l.productId))) throw new DomainError('purchase.product')
      return repo.create(storeId, { ...p, total: purchaseTotal(p.lines) })
    },
    list: (storeId: string) => repo.list(storeId),
    async receive(storeId: string, id: string, actorId: string | null) {
      if (!(await repo.receive(storeId, id, actorId))) throw new DomainError('purchase.not_open')
    },
    async cancel(storeId: string, id: string) {
      if (!(await repo.cancel(storeId, id))) throw new DomainError('purchase.not_open')
    },
    async pay(storeId: string, input: SupplierPaymentInput) {
      const p = validate(supplierPayment, input)
      await supplier(storeId, p.supplierId)
      await repo.pay(storeId, p)
    },
  }
}

export type Purchases = ReturnType<typeof createPurchases>
