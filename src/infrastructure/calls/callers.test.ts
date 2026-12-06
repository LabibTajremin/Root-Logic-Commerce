import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { autoCallSchema } from '@/modules/auto-call'
import { createCallers } from './callers'

const call = { to: '01711000001', text: 'Press 1', callbackUrl: 'https://shop.test/api/calls/t1' }
const s = autoCallSchema.parse({ providerUrl: 'https://ivr.test/call', token: 'sealed' })

describe('call providers (F10)', () => {
  it('posts the call with the opened token; a refusal throws', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 202 }))
    const open = (x: string) => `open(${x})`
    await createCallers({ mode: 'live', logFile: undefined, open, fetcher })(s)(call)
    expect(fetcher).toHaveBeenCalledWith('https://ivr.test/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer open(sealed)' },
      body: JSON.stringify(call),
    })
    const bad = createCallers({
      mode: 'live',
      logFile: undefined,
      open,
      fetcher: async () => new Response(null, { status: 401 }),
    })
    await expect(bad(s)(call)).rejects.toThrow('call provider answered 401')
  })
  it('log mode writes the call down (file or console)', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'calls-')), 'log')
    await createCallers({ mode: 'log', logFile: file, open: String })(s)(call)
    expect(await readFile(file, 'utf8')).toContain('"channel":"call"')
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    await createCallers({ mode: 'log', logFile: undefined, open: String })(s)(call)
    expect(info).toHaveBeenCalledWith('[call]', expect.stringContaining('Press 1'))
    info.mockRestore()
  })
})
