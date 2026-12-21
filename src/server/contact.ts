import 'server-only'
import type { ContactInput } from '@/lib/utils/schemas'
import { query } from './db'

/** Sans adresse IP : elle ne sert qu'à limiter les envois, voir rate-limit.ts. */
export const saveContactMessage = (
  message: Pick<ContactInput, 'first_name' | 'name' | 'email' | 'subject' | 'message'>,
) =>
  query(
    `INSERT INTO contact_messages (first_name, name, email, subject, message)
     VALUES ($1, $2, $3, $4, $5)`,
    [message.first_name, message.name, message.email, message.subject, message.message],
  )
