import type {
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createAnthropicText, type CreateClient } from './anthropic-text'

const stub = (msg: Partial<BetaMessage>) => {
  const sent: MessageCreateParamsNonStreaming[] = []
  const client: CreateClient = {
    beta: {
      messages: {
        create: async (p) => (
          sent.push(p),
          {
            model: 'claude-opus-5-5',
            stop_reason: 'end_turn',
            content: [],
            usage: {
              input_tokens: 10,
              output_tokens: 5,
              cache_read_input_tokens: null,
              cache_creation_input_tokens: null,
            },
            ...msg,
          } as unknown as BetaMessage
        ),
      },
    },
  }
  return { client, sent }
}

describe('Claude writing adapter (I6, spec §14)', () => {
  it('asks at low effort with fallbacks; JSON answers through structured outputs', async () => {
    const { client, sent } = stub({
      content: [
        { type: 'thinking', thinking: '', signature: 's' },
        { type: 'text', text: '{"title":"a",' },
        { type: 'text', text: '"description":"b"}' },
      ] as BetaMessage['content'],
      usage: {
        input_tokens: 10,
        output_tokens: 5,
        cache_read_input_tokens: 3,
        cache_creation_input_tokens: 2,
      } as BetaMessage['usage'],
    })
    const r = await createAnthropicText({ client, model: 'claude-opus-5-5' }).write({
      system: 'S',
      prompt: 'P',
      schema: z.object({ title: z.string().max(70), description: z.string() }),
    })
    expect(r).toEqual({
      model: 'claude-opus-5-5',
      refused: false,
      text: '{"title":"a","description":"b"}',
      usage: { input: 10, output: 5, cacheRead: 3, cacheWrite: 2 },
    })
    expect(sent[0]).toMatchObject({
      system: 'S',
      messages: [{ role: 'user', content: 'P' }],
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: { title: { type: 'string' }, description: { type: 'string' } },
            additionalProperties: false,
          },
        },
      },
    })
  })

  it('passes refusals on and sends plain requests without a format', async () => {
    const { client, sent } = stub({ stop_reason: 'refusal' })
    const r = await createAnthropicText({ client, model: 'claude-haiku-5-5' }).write({
      system: 'S',
      prompt: 'P',
    })
    expect(r).toMatchObject({ refused: true, text: '', usage: { cacheRead: 0, cacheWrite: 0 } })
    expect(sent[0]!.output_config).toEqual({ effort: 'low' })
  })

  it('builds the real client only when first asked', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:9'
    await expect(
      createAnthropicText({ model: 'claude-opus-5-5' }).write({ system: 'S', prompt: 'P' }),
    ).rejects.toThrow()
  }, 30_000)
})
