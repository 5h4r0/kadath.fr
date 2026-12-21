'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { clientSchema, idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { archiveClient, insertClient, saveClient } from '@/server/customers'

type Failure = { error: string } | undefined

const INVALID = 'Données invalides.'

export async function createClientAction(input: unknown): Promise<Failure> {
  const actor = await requireRole('admin')
  const parsed = clientSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? INVALID }

  await insertClient(actor, parsed.data)
  revalidatePath('/manage/clients')
  redirect('/manage/clients')
}

export async function updateClientAction(id: string, input: unknown): Promise<Failure> {
  const actor = await requireRole('admin')
  const clientId = idSchema.safeParse(id)
  const parsed = clientSchema.safeParse(input)
  if (!clientId.success) return { error: INVALID }
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? INVALID }

  await saveClient(actor, clientId.data, parsed.data)
  revalidatePath('/manage/clients')
  redirect(`/manage/clients/${clientId.data}`)
}

export async function archiveClientAction(id: string): Promise<Failure> {
  const actor = await requireRole('admin')
  const clientId = idSchema.safeParse(id)
  if (!clientId.success) return { error: INVALID }

  await archiveClient(actor, clientId.data)
  revalidatePath('/manage/clients')
  redirect('/manage/clients')
}
