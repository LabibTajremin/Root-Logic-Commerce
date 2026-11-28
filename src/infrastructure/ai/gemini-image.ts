import type { ImageGenPort, Picture } from '@/modules/ai'

type Part = { text?: string; inlineData?: { mimeType: string; data: string } }
type Reply = { candidates?: { content?: { parts?: Part[] } }[] }

const inline = (p: Picture): Part => ({
  inlineData: { mimeType: p.type, data: p.data.toString('base64') },
})

/**
 * I3 on Google's Gemini image model (Claude does not make images): one generateContent
 * call with the instruction and both pictures. Tested against stubbed replies only —
 * check with a real key (GEMINI_API_KEY) before a shop relies on it.
 */
export const createGeminiImage = ({
  apiKey,
  model,
  fetcher = fetch,
  timeoutMs = 90_000,
}: {
  apiKey: string | undefined
  model: string
  fetcher?: typeof fetch
  timeoutMs?: number
}): ImageGenPort => ({
  async compose({ prompt, person, product }) {
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set')
    const res = await fetcher(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }, inline(person), inline(product)] }],
          generationConfig: { responseModalities: ['IMAGE'] },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      },
    )
    if (!res.ok) throw new Error(`image provider answered ${res.status}`)
    const reply = (await res.json()) as Reply
    const image = reply.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData
    // No picture back (e.g. the provider's own safety filter): a failure, so the tries are refunded.
    if (!image) throw new Error('image provider returned no picture')
    return { data: Buffer.from(image.data, 'base64'), type: image.mimeType }
  },
})
