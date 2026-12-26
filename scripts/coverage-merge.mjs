// Coverage gate: every source file under src/ must be 100% covered (lines, branches,
// functions, statements) by the test layer that runs it:
//   • Vitest (unit + integration on PGlite) — raw V8 from vitest-monocart-coverage
//   • e2e browser V8 — for 'use client' components
//   • e2e Next server V8 (NODE_V8_COVERAGE) — for server components, actions, routes
// Each file is measured in one compilation; merging line ranges across differently
// compiled bundles (Vitest, server chunks, browser chunks) misaligns and is not reliable.
import { CoverageReport } from 'monocart-coverage-reports'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const METRICS = ['lines', 'branches', 'functions', 'statements']
// Explicit exclusions (spec §8): generated, migrations, pure types, data and config.
const EXCLUDED = [
  /\.test\.tsx?$/,
  /\.d\.ts$/,
  /\.css$/,
  /\.json$/,
  /\/migrations\//,
  /\/ports\.ts$/,
  /registry\.gen\.ts$/,
]

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
const sources = walk('src').filter((p) => !EXCLUDED.some((r) => r.test(p)))
const isClient = (p) => /^\s*['"]use client['"]/.test(readFileSync(p, 'utf8'))
const ours = (p) => p.startsWith('src/') && sources.includes(p)
// Coverage builds tag our files `rlc/src/…`; tools prefix it with the bundle folder.
const tagged = (p) => (p.includes('rlc/src/') ? p.slice(p.indexOf('rlc/src/') + 4) : null)
// One path per source, so copies of a module in different route bundles are merged.
const unify = (p) => (tagged(p) ? `rlc/${tagged(p)}` : p)

const layer = async (name, add, sourceFilter, extra = {}) => {
  const report = new CoverageReport({
    name: `coverage — ${name}`,
    outputDir: `coverage/${name}`,
    reports: ['v8', 'lcovonly'],
    sourceFilter,
    ...extra,
  })
  await add(report)
  return (await report.generate()) ?? { files: [] }
}

const unit = await layer(
  'unit',
  () => {},
  (p) => ours(p),
  { inputDir: ['.coverage/unit/raw'].filter((d) => existsSync(d)) },
)
const browser = await layer(
  'browser',
  () => {},
  (p) => tagged(p) !== null && ours(tagged(p)) && isClient(tagged(p)),
  {
    inputDir: ['.coverage/browser/raw'].filter((d) => existsSync(d)),
    sourcePath: unify,
  },
)
const server = await layer(
  'server',
  async (r) => existsSync('.coverage/server-v8') && (await r.addFromDir('.coverage/server-v8')),
  (p) => tagged(p) !== null && ours(tagged(p)) && !isClient(tagged(p)),
  { entryFilter: (e) => e.url.includes('.next-cov/server/'), sourcePath: unify },
)

const full = (f) => METRICS.every((m) => f.summary[m].total === 0 || f.summary[m].pct === 100)
const byFile = new Map()
for (const [name, res] of [
  ['unit', unit],
  ['browser', browser],
  ['server', server],
]) {
  for (const f of res.files ?? []) {
    const path = tagged(f.sourcePath) ?? f.sourcePath
    const prev = byFile.get(path)
    if (!prev || (!full(prev.f) && full(f))) byFile.set(path, { name, f })
  }
}

// webpack copies one server module into several chunks but runs one copy. The merge can then
// report webpack's own async wrapper as our function: it is mapped to our line 1 in the idle
// copies only. One copy that is 100% by itself settles it, as every line did run in it.
const built = '.next-cov/server'
const bundles = (existsSync(built) ? walk(built) : []).filter((m) => m.endsWith('.js.map'))

// A page bundle can also hold two copies: one for server components, one for client components
// rendered on the server. The report keeps the counts of the first only, so which page loaded
// first decided the result. Each copy is therefore measured with the other ones blanked out.
const copiesOf = (p, js, map) => {
  const sourceMap = new SourceMap(JSON.parse(map))
  const isOurs = (body, line) =>
    body.split('\n').some((text, i) => {
      const at = sourceMap.findEntry(line + i, text.search(/\S|$/))
      // An unmapped line gets the entry of an earlier one, which may be another module's.
      return at.generatedLine === line + i && at.originalSource.endsWith(`rlc/${p}`)
    })
  const bodies = [...js.matchAll(/^(\/\*{3}\/ \(.*=> \{\n)([^]*?)^\/\*{3}\/ \}\)/gm)]
    .map((m) => ({
      from: m.index,
      start: m.index + m[1].length,
      body: m[2],
      to: m.index + m[0].length,
    }))
    .filter(({ start, body }) => isOurs(body, js.slice(0, start).split('\n').length - 1))
    .map((m) => ({ ...m, end: m.start + m.body.length }))
  if (bodies.length < 2) return [{ source: js, blank: [] }]
  return bodies.map((own) => {
    const blank = bodies.filter((b) => b !== own)
    const source = blank.reduce(
      (s, b) =>
        s.slice(0, b.start) + s.slice(b.start, b.end).replace(/[^\n]/g, ' ') + s.slice(b.end),
      js,
    )
    return { source, blank }
  })
}
const dumps = '.coverage/server-v8'
const fullCopy = async (p) => {
  const runs = (existsSync(dumps) ? readdirSync(dumps) : []).map(
    (n) => JSON.parse(readFileSync(join(dumps, n), 'utf8')).result,
  )
  for (const map of bundles) {
    const text = readFileSync(map, 'utf8')
    if (!text.includes(`rlc/${p}"`)) continue
    const file = map.slice(0, -4)
    const entries = runs.flatMap((r) =>
      r.filter((e) => e.url.startsWith('file:') && fileURLToPath(e.url).endsWith(file)),
    )
    if (!entries.length) continue
    for (const { source, blank } of copiesOf(p, readFileSync(file, 'utf8'), text)) {
      const inBlank = ({ ranges: [r] }) =>
        blank.some((b) => r.startOffset >= b.from && r.endOffset <= b.to)
      const { files } = await layer(
        'server-copy',
        async (r) => {
          for (const e of entries)
            await r.add([
              {
                url: e.url,
                source,
                sourceMap: JSON.parse(text),
                functions: structuredClone(e.functions.filter((f) => !inBlank(f))),
              },
            ])
        },
        (x) => tagged(x) === p,
        { sourcePath: unify, logging: 'error' },
      )
      const f = files?.find((x) => tagged(x.sourcePath) === p)
      if (f && f.summary.lines.total > 0 && full(f)) return f
    }
  }
}

const below = [...byFile.values()].filter((h) => h.name === 'server' && !full(h.f)).length
const problems = []
for (const p of sources) {
  const hit = byFile.get(p)
  // Many files below 100% means a partial run, not this quirk; checking each would take ages.
  if (below <= 10 && hit?.name === 'server' && !full(hit.f)) hit.f = (await fullCopy(p)) ?? hit.f
  if (!hit) problems.push(`${p}: not executed by any test`)
  else if (!full(hit.f)) {
    const gaps = METRICS.filter((m) => hit.f.summary[m].pct !== 100 && hit.f.summary[m].total > 0)
      .map((m) => `${m} ${hit.f.summary[m].pct}%`)
      .join(', ')
    problems.push(`${p} (${hit.name}): ${gaps}`)
  }
}
console.log(`Coverage: ${sources.length - problems.length}/${sources.length} source files at 100%`)
if (problems.length) {
  console.error(`Below 100%:\n  ${problems.join('\n  ')}`)
  // Exact gaps (lines, branches, functions) for the failing files, so CI logs say what to fix.
  for (const p of problems.map((x) => x.split(/ \(|:/)[0])) {
    spawnSync('node', ['scripts/coverage-gaps.mjs', p.replace(/^src\//, '')], { stdio: 'inherit' })
    spawnSync('node', ['scripts/coverage-copies.mjs', p], { stdio: 'inherit' })
  }
  process.exit(1)
}
console.log('Coverage: 100% lines, branches, functions, statements for every source file')
