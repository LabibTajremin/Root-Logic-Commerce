import { DomainError } from '@/modules/shared'
import {
  KNOWLEDGE_MAX_CHARS,
  estimateTokens,
  knowledgeInput,
  knowledgeText,
} from '../domain/knowledge'

export type KnowledgeDoc = {
  id: string
  title: string
  text: string
  enabled: boolean
  createdAt: Date
}

export type KnowledgeRepo = {
  list(storeId: string): Promise<KnowledgeDoc[]>
  add(storeId: string, d: { title: string; text: string }): Promise<string>
  setEnabled(storeId: string, id: string, enabled: boolean): Promise<void>
  remove(storeId: string, id: string): Promise<void>
}

/** I1 "AI → Knowledge": what the shop chat may quote, within one size cap per shop. */
export const createKnowledge = ({ repo }: { repo: KnowledgeRepo }) => ({
  async list(storeId: string) {
    const docs = await repo.list(storeId)
    return {
      docs: docs.map((d) => ({ ...d, tokens: estimateTokens(d.text) })),
      used: docs.reduce((n, d) => n + d.text.length, 0),
      max: KNOWLEDGE_MAX_CHARS,
    }
  },
  async add(storeId: string, input: unknown) {
    const d = knowledgeInput.parse(input)
    const used = (await repo.list(storeId)).reduce((n, x) => n + x.text.length, 0)
    if (used + d.text.length > KNOWLEDGE_MAX_CHARS) throw new DomainError('ai.knowledge_full')
    return repo.add(storeId, d)
  },
  setEnabled: (storeId: string, id: string, enabled: boolean) =>
    repo.setEnabled(storeId, id, enabled),
  remove: (storeId: string, id: string) => repo.remove(storeId, id),
  /** The switched-on documents as one block for the chat. */
  async text(storeId: string) {
    return knowledgeText((await repo.list(storeId)).filter((d) => d.enabled))
  },
})

export type Knowledge = ReturnType<typeof createKnowledge>
