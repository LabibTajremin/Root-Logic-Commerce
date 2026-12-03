import Anthropic from '@anthropic-ai/sdk'
import type {
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { z } from 'zod'
import type { TextModelPort } from '@/modules/ai'
import { strictSchema } from './anthropic-chat'

/** The slice of the SDK client this adapter uses (a stub in unit tests). */
export type CreateClient = {
  beta: { messages: { create(params: MessageCreateParamsNonStreaming): Promise<BetaMessage> } }
}

/** I6 on Claude: one short answer at low effort, JSON when asked (structured outputs). */
export const createAnthropicText = ({
  client,
  model,
}: {
  client?: CreateClient
  model: string
}): TextModelPort => ({
  async write({ system, prompt, schema }) {
    // Built on first use, so a shop without AI never needs ANTHROPIC_API_KEY.
    client ??= new Anthropic()
    const msg = await client.beta.messages.create({
      model,
      max_tokens: 2000,
      system,
      messages: [{ role: 'user', content: prompt }],
      output_config: {
        effort: 'low',
        ...(schema && {
          format: {
            type: 'json_schema' as const,
            schema: strictSchema(z.toJSONSchema(schema)) as Record<string, unknown>,
          },
        }),
      },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    return {
      model: msg.model,
      refused: msg.stop_reason === 'refusal',
      text: msg.content.map((b) => (b.type === 'text' ? b.text : '')).join(''),
      usage: {
        input: msg.usage.input_tokens,
        output: msg.usage.output_tokens,
        cacheRead: msg.usage.cache_read_input_tokens ?? 0,
        cacheWrite: msg.usage.cache_creation_input_tokens ?? 0,
      },
    }
  },
})
