import type { TextModelPort } from '@/modules/ai'

/**
 * AI_TRANSPORT=log (dev/e2e) for I4: reads "name X; phone Y; address Z; area A; district D"
 * so the voice checkout can be tested without a provider.
 */
export const createScriptedVoice = (): TextModelPort => ({
  async write({ prompt }) {
    const said = /<said>([\s\S]*)<\/said>/.exec(prompt)![1]!
    const pick = (k: string) => new RegExp(`${k}\\s+([^;]+)`, 'i').exec(said)?.[1]?.trim() ?? ''
    return {
      model: 'scripted',
      refused: said.includes('refuse'),
      usage: { input: 200, output: 40, cacheRead: 0, cacheWrite: 0 },
      text: JSON.stringify({
        name: pick('name'),
        phone: pick('phone'),
        address: pick('address'),
        area: pick('area'),
        district: pick('district'),
      }),
    }
  },
})
