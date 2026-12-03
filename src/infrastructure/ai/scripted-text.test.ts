import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { copyInput, copyRequest } from '@/modules/ai'
import { createScriptedText } from './scripted-text'

const write = (o: Record<string, string>, schema?: z.ZodObject) =>
  createScriptedText().write({ ...copyRequest(copyInput.parse(o)), schema })

describe('scripted writing stand-in (AI_TRANSPORT=log)', () => {
  it('answers each job predictably', async () => {
    expect((await write({ task: 'description', name: 'Tea', text: 'fresh' })).text).toBe(
      'Tea — fresh.',
    )
    expect((await write({ task: 'description', name: 'Tea' })).text).toBe('Tea — made with care.')
    expect(JSON.parse((await write({ task: 'seo', name: 'Tea' }, z.object({}))).text)).toEqual({
      title: 'Tea | Buy online',
      description: 'Order Tea with cash on delivery.',
    })
    expect((await write({ task: 'translate', text: 'Tea', to: 'bn' })).text).toBe('[বাংলা] Tea')
    expect((await write({ task: 'translate', text: 'চা', to: 'en' })).text).toBe('[English] চা')
    expect((await write({ task: 'rewrite', text: 'Fresh tea' })).text).toBe('Fresh take: Fresh tea')
    expect(await write({ task: 'rewrite', text: 'please refuse' })).toMatchObject({ refused: true })
    await expect(write({ task: 'rewrite', text: 'provider down' })).rejects.toThrow('provider down')
  })
})
