import type {
  BetaMessage,
  BetaMessageStreamParams,
} from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { ChatTool } from '@/modules/ai'
import { createAnthropicChat, toolDefinition, type StreamingClient } from './anthropic-chat'

const usage = {
  input_tokens: 100,
  output_tokens: 20,
  cache_read_input_tokens: 50,
  cache_creation_input_tokens: null,
}
const message = (
  stop: string,
  content: unknown[],
  written: number | null = null,
  read: number | null = 50,
) =>
  ({
    model: 'claude-opus-5-5',
    stop_reason: stop,
    content,
    usage: { ...usage, cache_read_input_tokens: read, cache_creation_input_tokens: written },
  }) as unknown as BetaMessage

/** Plays back one message per round, and keeps every request. */
const client = (replies: BetaMessage[]) => {
  const sent: BetaMessageStreamParams[] = []
  const c: StreamingClient = {
    beta: {
      messages: {
        stream(params) {
          sent.push(structuredClone(params))
          const msg = replies[Math.min(sent.length - 1, replies.length - 1)]!
          return {
            on: (_e, listener) => listener(`r${sent.length}`),
            finalMessage: async () => msg,
          }
        },
      },
    },
  }
  return { c, sent }
}

const ran: unknown[] = []
const search: ChatTool = {
  name: 'search_products',
  description: 'find',
  input: z.object({ query: z.string().min(1).max(100) }),
  run: async (i) => (ran.push(i), '[]'),
}
const turns = [{ role: 'user' as const, text: 'attar?' }]

describe('Claude chat adapter (I1, spec §14)', () => {
  it('sends strict tools, low effort, fallbacks and a cached prefix; runs only valid tool calls', async () => {
    const { c, sent } = client([
      message('tool_use', [
        { type: 'text', text: 'Let me look.' },
        { type: 'tool_use', id: 'a', name: 'search_products', input: { query: 'attar' } },
        { type: 'tool_use', id: 'b', name: 'search_products', input: { query: '' } },
        { type: 'tool_use', id: 'c', name: 'delete_shop', input: {} },
      ]),
      message('end_turn', [{ type: 'text', text: 'We have none.' }], 30),
    ])
    const text: string[] = []
    const r = await createAnthropicChat({ client: c, model: 'claude-opus-5-5' }).converse({
      rules: 'RULES',
      knowledge: '<document title="x">y</document>',
      turns,
      tools: [search],
      onText: (d) => text.push(d),
    })
    expect(text).toEqual(['r1', 'r2'])
    expect(r).toEqual({
      model: 'claude-opus-5-5',
      refused: false,
      usage: { input: 200, output: 40, cacheRead: 100, cacheWrite: 30 },
    })
    expect(ran).toEqual([{ query: 'attar' }])
    const first = sent[0]!
    expect(first).toMatchObject({
      model: 'claude-opus-5-5',
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: 'attar?' }],
    })
    expect(first.system).toEqual([
      { type: 'text', text: 'RULES' },
      {
        type: 'text',
        text: 'Shop documents:\n<document title="x">y</document>',
        cache_control: { type: 'ephemeral' },
      },
    ])
    expect(first.tools).toEqual([
      {
        name: 'search_products',
        description: 'find',
        strict: true,
        input_schema: {
          type: 'object',
          properties: { query: { type: 'string' } },
          required: ['query'],
          additionalProperties: false,
        },
      },
    ])
    const results = sent[1]!.messages.at(-1)!
    expect(results).toEqual({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 'a', content: '[]' },
        { type: 'tool_result', tool_use_id: 'b', is_error: true, content: 'invalid input' },
        { type: 'tool_result', tool_use_id: 'c', is_error: true, content: 'invalid input' },
      ],
    })
  })

  it('stops on a refusal, on max_tokens, and after six tool rounds', async () => {
    const run = (replies: BetaMessage[]) => {
      const { c, sent } = client(replies)
      const p = createAnthropicChat({
        client: c,
        model: 'claude-haiku-5-5',
        effort: 'medium',
      }).converse({
        rules: 'R',
        knowledge: '',
        turns,
        tools: [search],
        onText: () => {},
      })
      return { p, sent }
    }
    const refused = run([message('refusal', [], null, null)])
    expect(await refused.p).toMatchObject({ refused: true })
    expect(refused.sent[0]!.output_config).toEqual({ effort: 'medium' })
    expect(refused.sent[0]!.system).toEqual([
      { type: 'text', text: 'R', cache_control: { type: 'ephemeral' } },
    ])
    const cut = run([
      message('max_tokens', [
        { type: 'tool_use', id: 'a', name: 'search_products', input: { query: 'x' } },
      ]),
    ])
    expect(await cut.p).toMatchObject({ refused: false })
    expect(cut.sent).toHaveLength(1)
    const loop = run([
      message('tool_use', [
        { type: 'tool_use', id: 'a', name: 'search_products', input: { query: 'x' } },
      ]),
    ])
    await loop.p
    expect(loop.sent).toHaveLength(6)
    expect(toolDefinition(search).strict).toBe(true)
  })

  it('builds the real client only when first asked, from the environment', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:9'
    const chat = createAnthropicChat({ model: 'claude-opus-5-5' })
    await expect(
      chat.converse({ rules: 'R', knowledge: '', turns, tools: [], onText: () => {} }),
    ).rejects.toThrow()
  }, 30_000)
})
