// Complète .next/standalone après `next build` : fichiers statiques, migrations et
// scripts, réunis en un fichier chacun pour tourner sans les dépendances de dev.
import { cp } from 'node:fs/promises'
import { build } from 'esbuild'

const out = '.next/standalone'
await cp('.next/static', `${out}/.next/static`, { recursive: true })
await cp('public', `${out}/public`, { recursive: true })
await cp('db', `${out}/db`, { recursive: true })
await build({
  entryPoints: ['scripts/db.ts', 'scripts/user.ts'],
  outdir: `${out}/scripts`,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['pg-native'],
  // pg est en CommonJS : il lui faut `require` dans un module.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  logLevel: 'warning',
})
