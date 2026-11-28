import { describe, expect, it } from 'vitest'
import { createGeminiImage } from './gemini-image'

const pic = (s: string) => ({ data: Buffer.from(s), type: 'image/jpeg' })
const req = { prompt: 'P', person: pic('me'), product: pic('kurta') }

const reply = (status: number, body: unknown) => {
  const calls: [string, RequestInit][] = []
  const fetcher = (async (url: string, init: RequestInit) => (
    calls.push([url, init]),
    new Response(JSON.stringify(body), { status })
  )) as unknown as typeof fetch
  return {
    calls,
    gen: createGeminiImage({ apiKey: 'k', model: 'gemini-2.5-flash-image', fetcher }),
  }
}

describe('Gemini try-on adapter (I3)', () => {
  it('sends the instruction and both pictures and reads the picture back', async () => {
    const { calls, gen } = reply(200, {
      candidates: [
        {
          content: {
            parts: [
              { text: 'here' },
              {
                inlineData: { mimeType: 'image/png', data: Buffer.from('out').toString('base64') },
              },
            ],
          },
        },
      ],
    })
    const out = await gen.compose(req)
    expect(out).toEqual({ data: Buffer.from('out'), type: 'image/png' })
    const [url, init] = calls[0]!
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
    )
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'k' })
    expect(JSON.parse(String(init.body))).toEqual({
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'P' },
            { inlineData: { mimeType: 'image/jpeg', data: Buffer.from('me').toString('base64') } },
            {
              inlineData: { mimeType: 'image/jpeg', data: Buffer.from('kurta').toString('base64') },
            },
          ],
        },
      ],
      generationConfig: { responseModalities: ['IMAGE'] },
    })
  })

  it('fails (so tries are given back) on errors, empty answers and a missing key', async () => {
    await expect(reply(429, {}).gen.compose(req)).rejects.toThrow('answered 429')
    await expect(reply(200, { candidates: [] }).gen.compose(req)).rejects.toThrow('no picture')
    await expect(reply(200, {}).gen.compose(req)).rejects.toThrow('no picture')
    await expect(reply(200, { candidates: [{}] }).gen.compose(req)).rejects.toThrow('no picture')
    await expect(createGeminiImage({ apiKey: undefined, model: 'm' }).compose(req)).rejects.toThrow(
      'GEMINI_API_KEY',
    )
  })
})
