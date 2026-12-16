'use client'

/**
 * Hosts cap one request near 4.5 MB (Vercel answers 413 before the shop sees it), and a phone
 * photo is often bigger. Photos over 1 MB shrink in the browser — the shop serves at most
 * 1600 px — and videos, plus any file still too big for one request, go up in parts ahead of
 * the form.
 */
const SHRINK_OVER = 1024 * 1024
const MAX_SIDE = 2048
const PART = 3 * 1024 * 1024
// What one request may still carry once the big files went ahead (leaves room for the fields).
const BUDGET = 3.5 * 1024 * 1024
const PHOTO = ['image/jpeg', 'image/png', 'image/webp']

const shrink = async (f: File) => {
  // A file the browser can't read goes as it is: the shop then says what is wrong with it.
  const bmp = await createImageBitmap(f).catch(() => null)
  if (!bmp) return f
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  // Photos stay JPEG; PNG and WebP (often logos) keep their transparency as WebP.
  const type = f.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
  const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), type, 0.85))
  return new File([blob], f.name, { type: blob.type })
}

const isFile = (v: FormDataEntryValue): v is File => typeof v !== 'string'

export const shrinkImages = async (data: FormData) => {
  const out = new FormData()
  for (const [k, v] of data)
    out.append(k, isFile(v) && PHOTO.includes(v.type) && v.size > SHRINK_OVER ? await shrink(v) : v)
  return out
}

const sendInParts = async (f: File, stage: (part: FormData) => Promise<void>) => {
  const id = crypto.randomUUID()
  const parts = Math.max(1, Math.ceil(f.size / PART))
  for (let i = 0; i < parts; i++) {
    const p = new FormData()
    p.set('id', id)
    p.set('index', String(i))
    p.set('part', f.slice(i * PART, (i + 1) * PART))
    await stage(p)
  }
  return `staged:${id}:${parts}:${f.type}`
}

export const stageLarge = async (data: FormData, stage: (part: FormData) => Promise<void>) => {
  const files = [...data.values()].filter(isFile)
  const ahead = new Set(files.filter((f) => f.type.startsWith('video/')))
  let left = files.reduce((n, f) => n + (ahead.has(f) ? 0 : f.size), 0)
  // Biggest first, so the fewest files take the slower route.
  for (const f of files.filter((x) => !ahead.has(x)).toSorted((a, b) => b.size - a.size)) {
    if (left <= BUDGET) break
    ahead.add(f)
    left -= f.size
  }
  const out = new FormData()
  for (const [k, v] of data)
    out.append(k, isFile(v) && ahead.has(v) ? await sendInParts(v, stage) : v)
  return out
}
