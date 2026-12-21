import { spawnSync } from 'node:child_process'
import { Client } from 'pg'

const SERVER =
  process.env.TEST_DATABASE_SERVER ?? 'postgresql://kadath:kadath@127.0.0.1:5434/postgres'

/** Recrée la base `kadath_test`, avec les vraies migrations et le contenu de départ. */
export default async function setup() {
  const admin = new Client({ connectionString: SERVER })
  await admin.connect()
  await admin.query('DROP DATABASE IF EXISTS kadath_test WITH (FORCE)')
  await admin.query('CREATE DATABASE kadath_test')
  await admin.end()

  const url = new URL(SERVER)
  url.pathname = '/kadath_test'
  process.env.DATABASE_URL = url.href
  for (const command of ['migrate', 'seed']) {
    const { status, stderr } = spawnSync('node', ['scripts/run.mjs', 'db', command], {
      encoding: 'utf8',
    })
    if (status !== 0) throw new Error(stderr)
  }
}
