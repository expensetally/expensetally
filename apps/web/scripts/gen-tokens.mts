import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildTokensCss } from '@expense-tally/tokens'

const out = fileURLToPath(new URL('../src/app/tokens.generated.css', import.meta.url))
writeFileSync(out, buildTokensCss())
console.log(`Wrote ${out}`)
