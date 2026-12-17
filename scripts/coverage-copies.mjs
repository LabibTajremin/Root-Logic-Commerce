// Diagnostics for a server file below 100%: which raw V8 dumps and server bundles carry a
// copy of it, and how many of each bundle's functions ran. One module can be bundled into
// several chunks; this shows which copy ran when only CI misses a function.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = process.argv[2]
const dir = '.coverage/server-v8'
if (file && existsSync(dir))
  for (const name of readdirSync(dir)) {
    const { result } = JSON.parse(readFileSync(`${dir}/${name}`, 'utf8'))
    console.log(`${name}: ${result.length} scripts`)
    for (const s of result) {
      if (!s.url.includes('.next-cov/server/')) continue
      const map = `${fileURLToPath(s.url)}.map`
      if (!existsSync(map) || !readFileSync(map, 'utf8').includes(file)) continue
      const ran = s.functions.filter((f) => f.ranges[0].count > 0).length
      console.log(`  ${s.url.slice(s.url.indexOf('.next-cov/'))}: ${ran}/${s.functions.length} ran`)
    }
  }
