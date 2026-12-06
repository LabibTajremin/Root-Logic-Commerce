// Renders the demo shop's pictures (studio-style bottle shots) with the pre-installed Chromium:
//   pnpm tsx scripts/demo/attar-aloy/render.ts
// Output: scripts/demo/attar-aloy/img/<key>.webp, committed so the seed needs no browser.
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { items, posters, type Item } from './catalog'

const dir = 'scripts/demo/attar-aloy'
const fontFile = (pkg: string, file: string) =>
  readFileSync(`node_modules/@fontsource/${pkg}/files/${file}`).toString('base64')
const css = `
@font-face{font-family:Serif;src:url(data:font/woff2;base64,${fontFile('dm-serif-display', 'dm-serif-display-latin-400-normal.woff2')})}
@font-face{font-family:Sans;src:url(data:font/woff2;base64,${fontFile('poppins', 'poppins-latin-400-normal.woff2')})}
html,body{margin:0;background:transparent}svg{display:block}`

const gold = (id: string) => `<linearGradient id="${id}" x1="0" x2="1">
  <stop offset="0" stop-color="#7A5A24"/><stop offset=".28" stop-color="#E8CC86"/>
  <stop offset=".5" stop-color="#B38B3F"/><stop offset=".72" stop-color="#F6E5B0"/><stop offset="1" stop-color="#8A6A2C"/></linearGradient>`

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k),
  )
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
const words = (name: string) => name.replace(/ (Attar|Body Spray)$/, '')

/** A crystal attar flask with a gold cap, centred on (cx, base). */
const attar = (u: string, liquid: string, cx: number, base: number, s: number, label?: string) => `
<g transform="translate(${cx} ${base}) scale(${s})">
  <defs>
    ${gold(`g${u}`)}
    <linearGradient id="l${u}" x1="0" x2="1"><stop offset="0" stop-color="${shade(liquid, -0.35)}"/>
      <stop offset=".45" stop-color="${shade(liquid, 0.12)}"/><stop offset="1" stop-color="${shade(liquid, -0.45)}"/></linearGradient>
    <linearGradient id="v${u}" y1="0" y2="1" x2="0"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <path d="M-190 -60 C-205 -260 -150 -420 -55 -470 L-55 -520 L55 -520 L55 -470 C150 -420 205 -260 190 -60 C185 -15 150 0 100 0 L-100 0 C-150 0 -185 -15 -190 -60Z"
    fill="url(#l${u})"/>
  <path d="M-190 -60 C-205 -260 -150 -420 -55 -470 L-55 -520 L55 -520 L55 -470 C150 -420 205 -260 190 -60 C185 -15 150 0 100 0 L-100 0 C-150 0 -185 -15 -190 -60Z"
    fill="url(#v${u})" stroke="#fff" stroke-opacity=".55" stroke-width="5"/>
  <path d="M-60 -440 C-120 -380 -150 -260 -140 -110" stroke="#fff" stroke-opacity=".55" stroke-width="22" fill="none" stroke-linecap="round"/>
  <path d="M120 -330 C140 -250 145 -170 138 -90" stroke="#fff" stroke-opacity=".25" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="M-150 -40 L150 -40" stroke="#000" stroke-opacity=".12" stroke-width="4"/>
  <rect x="-70" y="-560" width="140" height="48" rx="10" fill="url(#g${u})"/>
  <path d="M-58 -560 C-70 -650 -40 -760 0 -800 C40 -760 70 -650 58 -560Z" fill="url(#g${u})"/>
  <path d="M-30 -600 C-36 -660 -20 -720 0 -750" stroke="#FFF6D8" stroke-opacity=".7" stroke-width="8" fill="none" stroke-linecap="round"/>
  <circle cx="0" cy="-812" r="16" fill="url(#g${u})"/>
  ${
    label
      ? `<rect x="-118" y="-300" width="236" height="150" rx="14" fill="#FBF7EF" fill-opacity=".94" stroke="url(#g${u})" stroke-width="4"/>
  <text x="0" y="-262" text-anchor="middle" font-family="Sans" font-size="17" letter-spacing="6" fill="#8A6A2C">ATTAR ALOY</text>
  <text x="0" y="-212" text-anchor="middle" font-family="Serif" font-size="${label.length > 13 ? 26 : 32}" fill="#2B2230">${label}</text>
  <text x="0" y="-176" text-anchor="middle" font-family="Sans" font-size="15" letter-spacing="3" fill="#7B6F80">PERFUME OIL</text>`
      : ''
  }
</g>`

/** A body-spray can, centred on (cx, base). */
const spray = (u: string, colour: string, cx: number, base: number, s: number, label?: string) => `
<g transform="translate(${cx} ${base}) scale(${s})">
  <defs>
    <linearGradient id="c${u}" x1="0" x2="1"><stop offset="0" stop-color="${shade(colour, -0.45)}"/>
      <stop offset=".22" stop-color="${shade(colour, 0.3)}"/><stop offset=".32" stop-color="${shade(colour, 0.05)}"/>
      <stop offset=".78" stop-color="${shade(colour, -0.15)}"/><stop offset="1" stop-color="${shade(colour, -0.55)}"/></linearGradient>
    <linearGradient id="m${u}" x1="0" x2="1"><stop offset="0" stop-color="#8E9097"/><stop offset=".3" stop-color="#F4F5F7"/>
      <stop offset=".6" stop-color="#B9BCC3"/><stop offset="1" stop-color="#6E7078"/></linearGradient>
  </defs>
  <rect x="-135" y="-780" width="270" height="780" rx="34" fill="url(#c${u})"/>
  <rect x="-135" y="-40" width="270" height="40" rx="18" fill="url(#m${u})"/>
  <path d="M-135 -760 C-135 -800 -100 -830 -60 -835 L60 -835 C100 -830 135 -800 135 -760Z" fill="url(#m${u})"/>
  <rect x="-80" y="-990" width="160" height="165" rx="26" fill="url(#c${u})"/>
  <rect x="-80" y="-990" width="160" height="165" rx="26" fill="#fff" fill-opacity=".12"/>
  <rect x="-92" y="-722" width="16" height="660" rx="8" fill="#fff" fill-opacity=".35"/>
  ${
    label
      ? `<text transform="rotate(-90)" x="380" y="16" text-anchor="middle" font-family="Serif" font-size="${label.length > 12 ? 58 : 70}" fill="#fff">${label}</text>
  <text x="0" y="-650" text-anchor="middle" font-family="Sans" font-size="18" letter-spacing="7" fill="#fff" fill-opacity=".85">ATTAR ALOY</text>
  <text x="0" y="-90" text-anchor="middle" font-family="Sans" font-size="16" letter-spacing="4" fill="#fff" fill-opacity=".8">BODY SPRAY · 200 ML</text>`
      : ''
  }
</g>`

/** A gift box with a ribbon, centred on (cx, base). */
const box = (u: string, colour: string, ribbon: string, cx: number, base: number, s = 1) => `
<g transform="translate(${cx} ${base}) scale(${s})">
  <defs>
    <linearGradient id="b${u}" y1="0" y2="1" x2="0"><stop offset="0" stop-color="${shade(colour, 0.12)}"/><stop offset="1" stop-color="${shade(colour, -0.3)}"/></linearGradient>
    <linearGradient id="r${u}" x1="0" x2="1"><stop offset="0" stop-color="${shade(ribbon, -0.25)}"/><stop offset=".5" stop-color="${shade(ribbon, 0.35)}"/><stop offset="1" stop-color="${shade(ribbon, -0.25)}"/></linearGradient>
  </defs>
  <rect x="-330" y="-470" width="660" height="470" rx="12" fill="url(#b${u})"/>
  <rect x="-355" y="-560" width="710" height="120" rx="14" fill="${shade(colour, 0.05)}"/>
  <rect x="-355" y="-450" width="710" height="16" fill="#000" fill-opacity=".14"/>
  <rect x="-38" y="-560" width="76" height="560" fill="url(#r${u})"/>
  <path d="M0 -560 C-120 -700 -260 -650 -170 -580 C-120 -545 -50 -555 0 -560Z" fill="url(#r${u})"/>
  <path d="M0 -560 C120 -700 260 -650 170 -580 C120 -545 50 -555 0 -560Z" fill="url(#r${u})"/>
  <circle cx="0" cy="-560" r="30" fill="${shade(ribbon, -0.15)}"/>
  <text x="-190" y="-240" text-anchor="middle" font-family="Serif" font-size="46" fill="#fff" fill-opacity=".92">Attar</text>
  <text x="190" y="-240" text-anchor="middle" font-family="Serif" font-size="46" fill="#fff" fill-opacity=".92">Aloy</text>
</g>`

const shadow = (cx: number, y: number, rx: number) =>
  `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${rx * 0.12}" fill="#000" fill-opacity=".22" filter="url(#blur)"/>`

const stage = (w: number, h: number, bg: readonly [string, string], body: string) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bg" cx=".5" cy=".35" r=".85"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient>
    <linearGradient id="floor" y1="0" y2="1" x2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect y="${h * 0.8}" width="${w}" height="${h * 0.2}" fill="url(#floor)"/>
  ${body}
</svg>`

const product = (p: Item) => {
  const floor = 1240
  if (p.kind === 'attar')
    return stage(
      1200,
      1500,
      p.bg,
      shadow(600, floor + 60, 290) + attar(p.key, p.liquid, 600, floor + 60, 1.3, words(p.name)),
    )
  if (p.kind === 'spray')
    return stage(
      1200,
      1500,
      p.bg,
      shadow(600, floor + 60, 220) + spray(p.key, p.liquid, 600, floor + 60, 1.12, words(p.name)),
    )
  const front =
    p.key === 'couple-set'
      ? spray(`${p.key}a`, '#4A2A38', 395, floor + 10, 0.5) +
        spray(`${p.key}b`, '#DD8FAA', 805, floor + 10, 0.5)
      : attar(`${p.key}a`, '#5A2A1A', 330, floor + 10, 0.42) +
        attar(`${p.key}b`, '#C9B24E', 600, floor + 30, 0.46) +
        attar(`${p.key}c`, '#EDE3D2', 870, floor + 10, 0.42)
  return stage(
    1200,
    1500,
    p.bg,
    shadow(600, floor, 380) + box(p.key, p.liquid, p.ribbon, 600, floor - 150) + front,
  )
}

const poster = (bg: readonly [string, string], picks: readonly string[]) => {
  const at = [1090, 1400, 1700]
  const body = picks
    .map((key, i) => {
      const p = items.find((x) => x.key === key)!
      const x = at[i]!
      const s = i === 1 ? 0.58 : 0.46
      if (p.kind === 'spray')
        return shadow(x, 540, 110) + spray(`p${key}`, p.liquid, x, 540, s * 0.85)
      if (p.kind === 'box')
        return shadow(x, 540, 200) + box(`p${key}`, p.liquid, p.ribbon, x, 540, 0.5)
      return shadow(x, 540, 120) + attar(`p${key}`, p.liquid, x, 540, s)
    })
    .join('')
  return stage(1800, 600, bg, body)
}

const main = async () => {
  mkdirSync(join(dir, 'img'), { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  const shots: [string, string, number, number][] = [
    ...items.map((p): [string, string, number, number] => [p.key, product(p), 1200, 1500]),
    ...posters.map((p): [string, string, number, number] => [
      p.key,
      poster(p.bg, p.picks),
      1800,
      600,
    ]),
  ]
  for (const [key, svg, w, h] of shots) {
    await page.setViewportSize({ width: w, height: h })
    await page.setContent(`<style>${css}</style>${svg}`)
    await page.evaluate(() => document.fonts.ready)
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } })
    await sharp(png)
      .webp({ quality: 84 })
      .toFile(join(dir, 'img', `${key}.webp`))
    console.log(key)
  }
  await browser.close()
}

void main()
