// Lance un script TypeScript de ce dossier : `node scripts/run.mjs db migrate`.
import { spawnSync } from 'node:child_process'
import { buildSync } from 'esbuild'

const [name, ...args] = process.argv.slice(2)
const outfile = `node_modules/.cache/kadath/${name}.mjs`
buildSync({
  entryPoints: [`scripts/${name}.ts`],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
})
const { status } = spawnSync('node', ['--env-file-if-exists=.env.local', outfile, ...args], {
  stdio: 'inherit',
})
process.exit(status ?? 1)
