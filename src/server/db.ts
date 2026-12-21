import 'server-only'
import { Pool, type QueryResultRow, types } from 'pg'

// Les dates restent des chaînes : les composants les reçoivent telles quelles, et une
// date sans heure (échéance d'une facture) ne change pas de jour selon le fuseau.
types.setTypeParser(types.builtins.DATE, (value) => value)
types.setTypeParser(types.builtins.TIMESTAMPTZ, (value) => new Date(value).toISOString())

const globalStore = globalThis as typeof globalThis & { kadathPool?: Pool }

function pool(): Pool {
  // Créé à la première requête : la construction de l'image n'a pas de base.
  if (globalStore.kadathPool) return globalStore.kadathPool
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL manquante.')
  const created = new Pool({
    connectionString,
    max: 5,
    // Base injoignable : les pages publiques passent vite au contenu de secours.
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  })
  // Sans écouteur, une coupure de la base sur une connexion au repos arrête Node.
  created.on('error', (error) => console.error('[db]', error.message))
  globalStore.kadathPool = created
  return created
}

export async function query<Row extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  return (await pool().query<Row>(text, values)).rows
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === '23505'
