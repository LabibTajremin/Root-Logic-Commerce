import { appendFile } from 'node:fs/promises'
import type { AutoCallSettings, Caller } from '@/modules/auto-call'

/**
 * F10: a provider that takes { to, text, callbackUrl } as JSON with a Bearer token and later
 * posts { digit } to the callback. 'log' (dev/e2e) only writes the call down.
 */
export const createCallers =
  ({
    mode,
    logFile,
    open,
    fetcher = fetch,
  }: {
    mode: 'live' | 'log'
    logFile: string | undefined
    open: (sealed: string) => string
    fetcher?: typeof fetch
  }) =>
  (s: AutoCallSettings): Caller =>
    mode === 'log'
      ? async (c) => {
          const line = JSON.stringify({ at: new Date().toISOString(), channel: 'call', ...c })
          if (logFile) await appendFile(logFile, `${line}\n`)
          else console.info('[call]', line)
        }
      : async (c) => {
          const res = await fetcher(s.providerUrl, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${open(s.token)}`,
            },
            body: JSON.stringify(c),
          })
          if (!res.ok) throw new Error(`call provider answered ${res.status}`)
        }
