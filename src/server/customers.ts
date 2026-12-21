import 'server-only'
import type { Actor } from './access'
import { query } from './db'

// Données de gestion : administrateur seulement, un éditeur n'a que le CMS.

export type ClientFields = {
  first_name: string | null
  last_name: string | null
  email: string
  phone: string | null
  siret: string | null
  address: string | null
  activity: string | null
  description: string | null
  notes: string | null
  source: string | null
  status: string
}
export type Client = ClientFields & { id: string; created_at: string }

const CLIENT_COLUMNS = `id, first_name, last_name, email, phone, siret, address, activity,
  description, notes, source, status, created_at`

const clientValues = (client: ClientFields) => [
  client.first_name,
  client.last_name,
  client.email,
  client.phone,
  client.siret,
  client.address,
  client.activity,
  client.description,
  client.notes,
  client.source,
  client.status,
]

export const listClients = (_actor: Actor<'admin'>) =>
  query<Client>(
    `SELECT ${CLIENT_COLUMNS} FROM clients WHERE deleted_at IS NULL ORDER BY created_at DESC, id`,
  )

export async function findClient(_actor: Actor<'admin'>, id: string): Promise<Client | null> {
  const [client] = await query<Client>(
    `SELECT ${CLIENT_COLUMNS} FROM clients WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  )
  return client ?? null
}

export const insertClient = (_actor: Actor<'admin'>, client: ClientFields) =>
  query(
    `INSERT INTO clients (first_name, last_name, email, phone, siret, address, activity,
       description, notes, source, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    clientValues(client),
  )

export const saveClient = (_actor: Actor<'admin'>, id: string, client: ClientFields) =>
  query(
    `UPDATE clients SET first_name = $1, last_name = $2, email = $3, phone = $4, siret = $5,
       address = $6, activity = $7, description = $8, notes = $9, source = $10, status = $11
     WHERE id = $12 AND deleted_at IS NULL`,
    [...clientValues(client), id],
  )

export const archiveClient = (_actor: Actor<'admin'>, id: string) =>
  query('UPDATE clients SET deleted_at = now() WHERE id = $1', [id])

export type Project = {
  id: string
  title: string
  status: string
  start_date: string | null
  end_date: string | null
  created_at: string
  client_name: string
}

const CLIENT_NAME = `COALESCE(NULLIF(concat_ws(' ', c.first_name, c.last_name), ''), c.email)`

/** Tous les projets, ou ceux d'un client. */
export const listProjects = (_actor: Actor<'admin'>, clientId: string | null = null) =>
  query<Project>(
    `SELECT p.id, p.title, p.status, p.start_date, p.end_date, p.created_at,
       ${CLIENT_NAME} AS client_name
     FROM projects p JOIN clients c ON c.id = p.client_id
     WHERE p.deleted_at IS NULL AND ($1::uuid IS NULL OR p.client_id = $1)
     ORDER BY p.created_at DESC, p.id`,
    [clientId],
  )

export type Invoice = {
  id: string
  number: string
  status: string
  amount_ht: string
  tva_rate: string
  issued_at: string
  due_at: string | null
  project_title: string
  client_name: string
}

/** Toutes les factures, ou celles d'un client. */
export const listInvoices = (_actor: Actor<'admin'>, clientId: string | null = null) =>
  query<Invoice>(
    `SELECT i.id, i.number, i.status, i.amount_ht, i.tva_rate, i.issued_at, i.due_at,
       p.title AS project_title, ${CLIENT_NAME} AS client_name
     FROM invoices i JOIN projects p ON p.id = i.project_id JOIN clients c ON c.id = p.client_id
     WHERE i.deleted_at IS NULL AND ($1::uuid IS NULL OR p.client_id = $1)
     ORDER BY i.issued_at DESC, i.number DESC`,
    [clientId],
  )
