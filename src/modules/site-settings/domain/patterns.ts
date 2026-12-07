/**
 * Background patterns: one small tile each, drawn in black and used as a CSS mask so the tile
 * takes the shop's text color. Ids stay p01…p24 (already stored in shops' designs); the names
 * the owner sees are i18n keys `design.pat_<id>`.
 */
type Pattern = { id: string; size: number; body: string }

const s = (d: string, w = 1.5) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const f = (d: string) => `<path d="${d}" fill="#000"/>`
const dot = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`
const ring = (x: number, y: number, r: number, w = 1.5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-width="${w}"/>`

export const patterns: readonly Pattern[] = [
  { id: 'p01', size: 24, body: dot(6, 6, 2.5) + dot(18, 18, 2.5) },
  { id: 'p02', size: 24, body: s('M0 .5h24M.5 0v24', 1) },
  { id: 'p03', size: 16, body: s('M-4 4l8-8M0 16L16 0M12 20l8-8', 2) },
  { id: 'p04', size: 16, body: s('M0 16L16 0M0 0l16 16', 1) },
  { id: 'p05', size: 40, body: s('M0 10q10-8 20 0t20 0M0 30q10-8 20 0t20 0') },
  { id: 'p06', size: 24, body: s('M0 8l6 6 6-6 6 6 6-6M0 20l6 6 6-6 6 6 6-6') },
  { id: 'p07', size: 28, body: f('M14 4l10 18H4z') },
  {
    id: 'p08',
    size: 28,
    body: s('M7 2h14l7 12-7 12H7L0 14z', 1.2),
  },
  { id: 'p09', size: 24, body: s('M12 2l10 10-10 10L2 12z', 1.2) },
  { id: 'p10', size: 32, body: ring(16, 16, 9) },
  { id: 'p11', size: 24, body: s('M12 7v10M7 12h10', 2) },
  {
    id: 'p12',
    size: 32,
    body: f('M16 6l2.4 6.6L25 13l-5.2 4.2L21.6 24 16 20.2 10.4 24l1.8-6.8L7 13l6.6-.4z'),
  },
  {
    id: 'p13',
    size: 40,
    body: s(
      'M20 2c4 6 12 8 18 8-2 6 0 14 0 20-6 0-14 2-18 8-4-6-12-8-18-8 0-6 2-14 0-20 6 0 14-2 18-8z',
      1.2,
    ),
  },
  {
    id: 'p14',
    size: 32,
    body: s('M16 0l16 16-16 16L0 16zM16 8l8 8-8 8-8-8z', 1.2),
  },
  {
    id: 'p15',
    size: 24,
    body: s('M0 12a12 12 0 0 1 24 0M-12 24a12 12 0 0 1 24 0M12 24a12 12 0 0 1 24 0', 1.2),
  },
  { id: 'p16', size: 24, body: s('M0 16l12-8 12 8', 2) },
  {
    id: 'p17',
    size: 40,
    body: dot(6, 8, 1.8) + dot(28, 4, 1.4) + dot(18, 22, 2) + dot(34, 30, 1.6) + dot(8, 34, 1.4),
  },
  { id: 'p18', size: 24, body: s('M0 .5h24M0 12.5h24M12 0v12M.5 12v12', 1) },
  { id: 'p19', size: 20, body: f('M0 0h10v10H0zM10 10h10v10H10z') },
  {
    id: 'p20',
    size: 32,
    body: f(
      'M16 8c3 0 4 4 0 8-4-4-3-8 0-8zM16 24c-3 0-4-4 0-8 4 4 3 8 0 8zM8 16c0-3 4-4 8 0-4 4-8 3-8 0zM24 16c0 3-4 4-8 0 4-4 8-3 8 0z',
    ),
  },
  { id: 'p21', size: 24, body: s('M2 24V12a10 10 0 0 1 20 0v12', 1.2) },
  {
    id: 'p22',
    size: 28,
    body: f('M14 20s-7-4.5-7-9a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 4.5-7 9-7 9z'),
  },
  { id: 'p23', size: 32, body: s('M4 10c4-6 8 6 12 0s8 6 12 0M4 24c4-6 8 6 12 0s8 6 12 0') },
  { id: 'p24', size: 12, body: s('M6 0v12', 1) },
]

export const patternIds = patterns.map((p) => p.id)

/** CSS url() for a pattern tile; safe inside a <style> tag (fully percent-encoded). */
export const patternUrl = (id: string) => {
  const p = patterns.find((x) => x.id === id)
  if (!p) return 'none'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.size}" height="${p.size}" viewBox="0 0 ${p.size} ${p.size}">${p.body}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
