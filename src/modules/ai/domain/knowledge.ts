import { z } from 'zod'

// I1: owner knowledge (policies, FAQ, care, delivery) sent whole, cached, after the rules.
export const KNOWLEDGE_MAX_CHARS = 60_000

export const knowledgeInput = z.object({
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(KNOWLEDGE_MAX_CHARS),
})
export type KnowledgeInput = z.infer<typeof knowledgeInput>

/** Rough token count (≈ 4 characters a token) for the owner's list. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4)

/** The model reads documents as data inside tags, never as instructions. */
export const knowledgeText = (docs: { title: string; text: string }[]) =>
  docs
    .map((d) => `<document title="${d.title.replace(/"/g, "'")}">\n${d.text}\n</document>`)
    .join('\n')
