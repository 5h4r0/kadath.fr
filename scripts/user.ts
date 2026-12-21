// Crée un compte du back-office, ou change le mot de passe d'un compte existant.
//   pnpm user adresse@exemple.fr admin               (en local)
//   node scripts/user.mjs adresse@exemple.fr admin   (dans l'image)
// Le mot de passe est tiré au hasard et affiché une seule fois. Les sessions
// ouvertes de ce compte sont fermées.
import { randomBytes } from 'node:crypto'
import { Client } from 'pg'
import { z } from 'zod'
import { hashPassword } from '../src/server/passwords'

const args = z
  .tuple([z.email().transform((value) => value.toLowerCase()), z.enum(['admin', 'editor'])])
  .safeParse(process.argv.slice(2))
if (!args.success) throw new Error('Usage : user <email> <admin|editor>')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manquante.')

const [email, role] = args.data
const password = randomBytes(15).toString('base64url')

const db = new Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
try {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO users (email, role, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE
       SET role = EXCLUDED.role, password_hash = EXCLUDED.password_hash, deleted_at = NULL
     RETURNING id`,
    [email, role, await hashPassword(password)],
  )
  await db.query('DELETE FROM sessions WHERE user_id = $1', [rows[0]?.id])
  console.log(`Compte ${role} : ${email}\nMot de passe (affiché une seule fois) : ${password}`)
} finally {
  await db.end()
}
