// Lighthouse gate (spec §8): the production build must score ≥ 95 in every category on
// mobile for the indexable storefront pages. Checkout/track/order pages are noindex on purpose.
// Two shops: a fresh one, and the Attar Aloy demo with every home block filled (spec Phase 19).
// The full home only warns: its hero photo races ~165 KB of framework JS on simulated 4G and
// scores 94–96, and the owner chose a warning over trimming animations or blocks to pass.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from '@playwright/test'
import { e2eEnv } from './e2e-env.mjs'

const MIN = 95
const RUNS = 3
const port = '3320'
const shops = [
  { name: 'fresh shop', dir: '.lh', pages: ['/', '/search', '/search?q=tea'], fill: false },
  { name: 'every home block on', dir: '.lh-full', pages: ['/'], fill: true, warnOnly: true },
]
const failures = []
const warnings = []

const sh = (cmd, args, env) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}`)
}

for (const shop of shops) {
  rmSync(shop.dir, { recursive: true, force: true })
  mkdirSync(shop.dir)
  const env = {
    ...process.env,
    ...e2eEnv,
    DATABASE_URL: `pglite:${shop.dir}/db`,
    MEDIA_DIR: `${shop.dir}/media`,
  }
  if (shop.fill) {
    sh('pnpm', ['-s', 'db:seed'], { ...env, SEED_DEMO: 'attar-aloy' })
    sh('pnpm', ['-s', 'tsx', 'scripts/fill-home.ts'], env)
  }
  const server = spawn('pnpm', ['next', 'start', '-p', port, '-H', '127.0.0.1'], {
    stdio: 'ignore',
    env,
    detached: true,
  })
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break
    } catch {}
    await wait(500)
  }

  // Like Lighthouse CI: warm the server, run each page 3 times, gate on the median score.
  for (const path of shop.pages) await fetch(`http://127.0.0.1:${port}${path}`)
  for (const [i, path] of shop.pages.entries()) {
    const runs = []
    for (let n = 0; n < RUNS; n++) {
      const out = `${shop.dir}/report-${i}-${n}.json`
      spawnSync(
        'pnpm',
        [
          'dlx',
          'lighthouse@12.8.2',
          `http://127.0.0.1:${port}${path}`,
          '--quiet',
          '--output=json',
          `--output-path=${out}`,
          '--only-categories=performance,accessibility,best-practices,seo',
          '--chrome-flags=--headless=new --no-sandbox',
        ],
        { stdio: 'inherit', env: { ...process.env, CHROME_PATH: chromium.executablePath() } },
      )
      runs.push(JSON.parse(readFileSync(out, 'utf8')).categories)
    }
    const scores = Object.fromEntries(
      Object.keys(runs[0]).map((k) => {
        const all = runs.map((r) => Math.round(r[k].score * 100)).sort((a, b) => a - b)
        return [k, all[Math.floor(RUNS / 2)]]
      }),
    )
    console.log(`lighthouse ${shop.name} ${path} (median of ${RUNS})`, scores)
    for (const [k, v] of Object.entries(scores))
      if (v < MIN)
        (shop.warnOnly ? warnings : failures).push(`${shop.name} ${path} ${k} ${v} < ${MIN}`)
  }
  try {
    process.kill(-server.pid, 'SIGINT')
  } catch {}
  // The next shop reuses the port.
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/`)
      await wait(250)
    } catch {
      break
    }
  }
}
if (warnings.length) console.warn(`Lighthouse warning (not a failure):\n  ${warnings.join('\n  ')}`)
if (failures.length) {
  console.error(`Lighthouse below ${MIN}:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`Lighthouse: every gated page ≥ ${MIN} in every category`)
