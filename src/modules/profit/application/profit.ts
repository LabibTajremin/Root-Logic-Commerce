import { DomainError, validate } from '@/modules/shared'
import { calculateProfit, profitInput, type ProfitInput } from '../domain/profit'

export type SavedCalc = { id: string; input: ProfitInput; createdAt: Date }

export type ProfitRepo = {
  add(storeId: string, input: ProfitInput): Promise<string>
  list(storeId: string): Promise<SavedCalc[]>
  remove(storeId: string, id: string): Promise<void>
}

/** G2: save a calculation, see the history, compare a few side by side. */
export const createProfitCalc = ({ repo }: { repo: ProfitRepo }) => {
  const withResult = (c: SavedCalc) => ({ ...c, result: calculateProfit(c.input) })
  return {
    save: async (storeId: string, input: ProfitInput) =>
      repo.add(storeId, validate(profitInput, input)),
    history: async (storeId: string) => (await repo.list(storeId)).map(withResult),
    async get(storeId: string, id: string) {
      const c = (await repo.list(storeId)).find((x) => x.id === id)
      if (!c) throw new DomainError('profit.not_found')
      return withResult(c)
    },
    /** Two or three saved calculations, in the order asked for. */
    async compare(storeId: string, ids: string[]) {
      const all = await repo.list(storeId)
      return ids
        .map((id) => all.find((c) => c.id === id))
        .filter((c) => c !== undefined)
        .slice(0, 3)
        .map(withResult)
    },
    remove: (storeId: string, id: string) => repo.remove(storeId, id),
  }
}

export type ProfitCalc = ReturnType<typeof createProfitCalc>
