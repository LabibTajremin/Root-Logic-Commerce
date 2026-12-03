import type { z } from 'zod'
import { DomainError } from '@/modules/shared'
import { clampSeo, copyInput, copyRequest, seoOutput } from '../domain/copy'
import type { TokenUse } from '../domain/usage'
import type { AiUsage } from './usage'

export type TextModelPort = {
  /** One request, one answer; with `schema` the answer is JSON matching it. */
  write(req: {
    system: string
    prompt: string
    schema?: z.ZodObject
  }): Promise<{ text: string; model: string; usage: TokenUse; refused: boolean }>
}

/** I6: writing helpers, each one "writing help" unit of the shop's AI quota. */
export const createCopy = ({ model, usage }: { model: TextModelPort; usage: AiUsage }) => ({
  async write(storeId: string, input: unknown) {
    const i = copyInput.parse(input)
    if (!i.text && !i.name) throw new DomainError('ai.copy_empty')
    const req = copyRequest(i)
    const period = await usage.reserve(storeId, 'copy')
    let out: Awaited<ReturnType<TextModelPort['write']>>
    try {
      out = await model.write({ ...req, ...(req.json && { schema: seoOutput }) })
    } catch (e) {
      await usage.refund(storeId, 'copy', period)
      throw e
    }
    await usage.record(storeId, 'copy', period, out.model, out.usage)
    if (out.refused || !out.text.trim()) throw new DomainError('ai.refused')
    return req.json
      ? { fields: clampSeo(seoOutput.parse(JSON.parse(out.text))) }
      : { text: out.text.trim() }
  },
})

export type Copy = ReturnType<typeof createCopy>
