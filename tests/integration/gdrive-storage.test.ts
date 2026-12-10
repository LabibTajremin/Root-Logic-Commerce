import { describe, expect, it } from 'vitest'
import { createDriveStorage } from '@/infrastructure/storage/gdrive-storage'

const config = { clientId: 'C', clientSecret: 'S', refreshToken: 'R', folderId: 'F' }

type Call = { url: string; method: string; type: string | null; auth: string | null; body: string }

/** A fake Drive: answers token, lookup, upload and download requests from a file table. */
const fakeDrive = (files: Record<string, { id: string; data: string }> = {}, fail = '') => {
  const calls: Call[] = []
  let next = 1
  const fetcher = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input)
    const headers = new Headers(init.headers)
    const body =
      init.body instanceof URLSearchParams
        ? init.body.toString()
        : init.body
          ? Buffer.from(init.body as Uint8Array).toString()
          : ''
    calls.push({
      url,
      method: init.method ?? 'GET',
      type: headers.get('content-type'),
      auth: headers.get('authorization'),
      body,
    })
    const step = url.startsWith('https://oauth2')
      ? 'token'
      : url.includes('?q=')
        ? 'lookup'
        : url.includes('/upload/')
          ? 'upload'
          : 'download'
    if (step === fail) return new Response(null, { status: 500 })
    if (step === 'token')
      return Response.json({ access_token: `T${calls.length}`, expires_in: 3600 })
    if (step === 'lookup') {
      const name = /name = '((?:[^'\\]|\\.)*)'/
        .exec(decodeURIComponent(url))![1]!
        .replace(/\\(.)/g, '$1')
      const f = files[name]
      return Response.json({ files: f ? [{ id: f.id }] : [] })
    }
    if (step === 'upload') {
      if (init.method === 'PATCH') {
        const id = /files\/([^?]+)/.exec(url)![1]!
        const f = Object.values(files).find((x) => x.id === id)!
        f.data = body
        return Response.json({ id })
      }
      const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n/.exec(body)![1]!) as { name: string }
      const data = /octet-stream\r\n\r\n([\s\S]*)\r\n--rlc-/.exec(body)![1]!
      const id = `new${next++}`
      files[meta.name] = { id, data }
      return Response.json({ id })
    }
    const id = /files\/([^?]+)/.exec(url)![1]!
    return new Response(Object.values(files).find((x) => x.id === id)!.data)
  }
  return { calls, files, fetcher: fetcher as typeof fetch }
}

const text = (b: Uint8Array | null) => (b ? Buffer.from(b).toString() : null)

describe('Google Drive storage', () => {
  it('uploads a new file into the folder and reads it back, signing in once', async () => {
    const d = fakeDrive()
    const s = createDriveStorage(config, d.fetcher)
    await s.put("store/it's", new TextEncoder().encode('hello'))
    expect(d.files["store/it's"]).toEqual({ id: 'new1', data: 'hello' })
    expect(text(await s.get("store/it's"))).toBe('hello')

    const [token, lookup, upload, download] = d.calls
    expect(token!.body).toBe('client_id=C&client_secret=S&refresh_token=R&grant_type=refresh_token')
    expect(decodeURIComponent(lookup!.url)).toContain("name = 'store/it\\'s' and 'F' in parents")
    expect(upload).toMatchObject({ method: 'POST', auth: 'Bearer T1' })
    expect(upload!.type).toMatch(/^multipart\/related; boundary=rlc-/)
    expect(upload!.body).toContain('"parents":["F"]')
    // The id from the upload is remembered, so reading needs no second lookup or sign-in.
    expect(download).toMatchObject({ method: 'GET', auth: 'Bearer T1' })
    expect(d.calls).toHaveLength(4)
  })

  it('overwrites a file that is already in the folder', async () => {
    const d = fakeDrive({ k: { id: 'old', data: 'v1' } })
    const s = createDriveStorage(config, d.fetcher)
    await s.put('k', new TextEncoder().encode('v2'))
    expect(d.calls[2]).toMatchObject({
      method: 'PATCH',
      url: expect.stringContaining('/files/old?uploadType=media'),
    })
    expect(text(await s.get('k'))).toBe('v2')
  })

  it('returns null for a key that is not in the folder', async () => {
    const d = fakeDrive()
    expect(await createDriveStorage(config, d.fetcher).get('missing')).toBeNull()
  })

  it('signs in again once the token has expired', async () => {
    const d = fakeDrive({ a: { id: 'a', data: '' }, b: { id: 'b', data: '' } })
    const expiring = (async (input: string | URL | Request, init?: RequestInit) => {
      const res = await d.fetcher(input, init)
      return String(input).startsWith('https://oauth2')
        ? Response.json({ access_token: 'X', expires_in: 60 })
        : res
    }) as typeof fetch
    const s = createDriveStorage(config, expiring)
    await s.get('a')
    await s.get('b')
    // A token within a minute of expiry is never reused: each of the 4 Drive requests signs in.
    expect(d.calls.filter((c) => c.url.startsWith('https://oauth2'))).toHaveLength(4)
  })

  it.each([
    ['token', 'Google Drive sign-in failed: 500'],
    ['lookup', 'Google Drive lookup failed: 500'],
    ['upload', 'Google Drive upload failed: 500'],
  ])('reports a failed %s', async (step, message) => {
    const d = fakeDrive({}, step)
    await expect(
      createDriveStorage(config, d.fetcher).put('k', new Uint8Array([1])),
    ).rejects.toThrow(message)
  })

  it('reports failed updates and downloads', async () => {
    const d = fakeDrive({ k: { id: 'k', data: 'x' } }, 'upload')
    const s = createDriveStorage(config, d.fetcher)
    await expect(s.put('k', new Uint8Array([1]))).rejects.toThrow('Google Drive update failed: 500')
    const d2 = fakeDrive({ k: { id: 'k', data: 'x' } }, 'download')
    await expect(createDriveStorage(config, d2.fetcher).get('k')).rejects.toThrow(
      'Google Drive download failed: 500',
    )
  })
})
