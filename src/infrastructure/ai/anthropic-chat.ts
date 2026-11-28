import Anthropic from '@anthropic-ai/sdk'
import type {
  BetaMessage,
  BetaMessageParam,
  BetaMessageStreamParams,
  BetaTextBlockParam,
  BetaTool,
  BetaToolResultBlockParam,
} from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { z } from 'zod'
import type { ChatModelPort, ChatTool, TokenUse } from '@/modules/ai'

/** The slice of the SDK client this adapter uses (a stub in unit tests). */
export type StreamingClient = {
  beta: {
    messages: {
      stream(params: BetaMessageStreamParams): {
        on(event: 'text', listener: (delta: string) => void): unknown
        finalMessage(): Promise<BetaMessage>
      }
    }
  }
}

// Strict tools accept a subset of JSON Schema; limits are checked with zod before running.
const UNSUPPORTED = new Set(['$schema', 'minLength', 'maxLength', 'minimum', 'maximum'])
export const strictSchema = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(strictSchema)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([k]) => !UNSUPPORTED.has(k))
            .map(([k, x]) => [k, strictSchema(x)]),
        )
      : v

export const toolDefinition = (t: ChatTool): BetaTool => ({
  name: t.name,
  description: t.description,
  input_schema: strictSchema(z.toJSONSchema(t.input)) as BetaTool['input_schema'],
  strict: true,
})

const MAX_ROUNDS = 6

/**
 * I1 on Claude (spec §14): low effort, refusal fallbacks, a cached frozen prefix
 * (tools → rules → shop documents), streamed text, and every stop reason checked.
 */
export const createAnthropicChat = ({
  client,
  model,
  effort = 'low',
}: {
  client?: StreamingClient
  model: string
  /** Spec §14: low for the shop chat, medium for "Do it with AI". */
  effort?: 'low' | 'medium'
}): ChatModelPort => ({
  async converse({ rules, knowledge, turns, tools, onText }) {
    // Built on first use, so a shop without AI never needs ANTHROPIC_API_KEY.
    client ??= new Anthropic()
    const system: BetaTextBlockParam[] = [
      { type: 'text', text: rules },
      ...(knowledge ? [{ type: 'text' as const, text: `Shop documents:\n${knowledge}` }] : []),
    ]
    system.at(-1)!.cache_control = { type: 'ephemeral' }
    const messages: BetaMessageParam[] = turns.map((t) => ({ role: t.role, content: t.text }))
    const usage: TokenUse = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
    let served = model
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const stream = client.beta.messages.stream({
        model,
        max_tokens: 4096,
        system,
        tools: tools.map(toolDefinition),
        messages,
        output_config: { effort },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      })
      stream.on('text', onText)
      const msg = await stream.finalMessage()
      served = msg.model
      usage.input += msg.usage.input_tokens
      usage.output += msg.usage.output_tokens
      usage.cacheRead += msg.usage.cache_read_input_tokens ?? 0
      usage.cacheWrite += msg.usage.cache_creation_input_tokens ?? 0
      if (msg.stop_reason === 'refusal') return { model: served, usage, refused: true }
      const calls = msg.content.filter((b) => b.type === 'tool_use')
      // max_tokens may cut a tool input short: never run it, keep the text so far.
      if (msg.stop_reason !== 'tool_use' || calls.length === 0) break
      messages.push({ role: 'assistant', content: msg.content })
      const results: BetaToolResultBlockParam[] = await Promise.all(
        calls.map(async (c) => {
          const tool = tools.find((t) => t.name === c.name)
          const input = tool?.input.safeParse(c.input)
          if (!tool || !input?.success)
            return {
              type: 'tool_result' as const,
              tool_use_id: c.id,
              is_error: true,
              content: 'invalid input',
            }
          return {
            type: 'tool_result' as const,
            tool_use_id: c.id,
            content: await tool.run(input.data),
          }
        }),
      )
      messages.push({ role: 'user', content: results })
    }
    return { model: served, usage, refused: false }
  },
})
