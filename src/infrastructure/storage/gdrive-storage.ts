import type { StoragePort } from '@/modules/media'

export type GDriveConfig = {
  clientId: string
  clientSecret: string
  refreshToken: string
  folderId: string
}

const API = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
// Shared drives (Workspace) and My Drive folders both work.
const ALL = 'supportsAllDrives=true'

/**
 * Media in one Google Drive folder, as the owner's own account (an OAuth refresh token, since
 * service accounts have no Drive space of their own). Drive has no paths, so each key is one
 * file in the folder, named after the key; ids found are remembered.
 */
export const createDriveStorage = (c: GDriveConfig, fetcher: typeof fetch = fetch): StoragePort => {
  let token = { value: '', until: 0 }
  const ids = new Map<string, string>()
  const accessToken = async () => {
    if (token.until > Date.now()) return token.value
    const res = await fetcher('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: c.clientId,
        client_secret: c.clientSecret,
        refresh_token: c.refreshToken,
        grant_type: 'refresh_token',
      }),
    })
    if (!res.ok) throw new Error(`Google Drive sign-in failed: ${res.status}`)
    const t = (await res.json()) as { access_token: string; expires_in: number }
    token = { value: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 }
    return token.value
  }
  const call = async (
    what: string,
    url: string,
    { type = 'application/octet-stream', ...init }: RequestInit & { type?: string } = {},
  ) => {
    const res = await fetcher(url, {
      ...init,
      headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': type },
    })
    if (!res.ok) throw new Error(`Google Drive ${what} failed: ${res.status}`)
    return res
  }
  const find = async (key: string) => {
    const known = ids.get(key)
    if (known) return known
    const q = `name = '${key.replace(/['\\]/g, '\\$&')}' and '${c.folderId}' in parents and trashed = false`
    const res = await call(
      'lookup',
      `${API}?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1&includeItemsFromAllDrives=true&${ALL}`,
    )
    const id = ((await res.json()) as { files: { id: string }[] }).files[0]?.id ?? null
    if (id) ids.set(key, id)
    return id
  }
  return {
    async put(key, data) {
      const id = await find(key)
      if (id) {
        await call('update', `${UPLOAD}/${id}?uploadType=media&${ALL}`, {
          method: 'PATCH',
          body: Buffer.from(data),
        })
        return
      }
      // Drive's one-request upload: JSON metadata, then the bytes, as multipart/related.
      const b = `rlc-${crypto.randomUUID()}`
      const head = `--${b}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ name: key, parents: [c.folderId] })}\r\n--${b}\r\ncontent-type: application/octet-stream\r\n\r\n`
      const res = await call('upload', `${UPLOAD}?uploadType=multipart&fields=id&${ALL}`, {
        method: 'POST',
        type: `multipart/related; boundary=${b}`,
        body: Buffer.concat([Buffer.from(head), Buffer.from(data), Buffer.from(`\r\n--${b}--`)]),
      })
      ids.set(key, ((await res.json()) as { id: string }).id)
    },
    async get(key) {
      const id = await find(key)
      if (!id) return null
      const res = await call('download', `${API}/${id}?alt=media&${ALL}`)
      return new Uint8Array(await res.arrayBuffer())
    },
  }
}
