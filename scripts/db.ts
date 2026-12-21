// Base de données : `migrate` applique db/migrations, `seed` ajoute le contenu de
// départ. Sans risque à relancer : ce qui est déjà en place n'est pas touché.
//   pnpm db migrate | pnpm db seed          (en local)
//   node scripts/db.mjs migrate             (dans l'image)
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Client } from 'pg'
import { HOMEPAGE_FALLBACK } from '../src/lib/homepage-fallback'

async function migrate(db: Client) {
  await db.query('SELECT pg_advisory_lock(7351)')
  await db.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`,
  )
  const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations')
  const done = new Set(rows.map((row) => row.name))
  const files = (await readdir(join('db', 'migrations'))).filter((name) => name.endsWith('.sql'))

  for (const name of files.sort()) {
    if (done.has(name)) continue
    const sql = await readFile(join('db', 'migrations', name), 'utf8')
    await transaction(db, async () => {
      await db.query(sql)
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name])
    })
    console.log(`appliquée : ${name}`)
  }
  console.log('Base à jour.')
}

async function seed(db: Client) {
  const { rows } = await db.query('SELECT id FROM cms_pages LIMIT 1')
  if (rows.length > 0) return console.log('La base a déjà des pages : rien ajouté.')

  const sql = await readFile(join('db', 'seed.sql'), 'utf8')
  await transaction(db, async () => {
    await db.query(sql)
    for (const section of HOMEPAGE_FALLBACK) {
      await db.query(
        `INSERT INTO page_sections (page_id, type, order_index, is_visible, content)
         SELECT id, $1, $2, $3, $4::jsonb FROM cms_pages WHERE slug = 'homepage'`,
        [section.type, section.order_index, section.is_visible, JSON.stringify(section.content)],
      )
    }
  })
  console.log('Contenu de départ ajouté.')
}

async function transaction(db: Client, work: () => Promise<void>) {
  await db.query('BEGIN')
  try {
    await work()
    await db.query('COMMIT')
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}

const COMMANDS: Record<string, (db: Client) => Promise<void>> = { migrate, seed }
const command = COMMANDS[process.argv[2] ?? '']
if (!command) throw new Error('Usage : db migrate | seed')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manquante.')

const db = new Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
try {
  await command(db)
} finally {
  await db.end()
}
