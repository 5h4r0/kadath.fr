'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { newPageSchema, pageChangesSchema } from '@/lib/cms/page-schemas'
import { idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { archivePage, insertPage, savePage } from '@/server/content'
import { isUniqueViolation } from '@/server/db'

type Result = { error: string | null }

const INVALID = 'Données invalides.'

function explain(error: unknown): string {
  if (isUniqueViolation(error)) return 'Ce slug est déjà utilisé par une autre page.'
  console.error('[cms]', error)
  return "Erreur d'enregistrement."
}

export async function createPage(input: unknown): Promise<Result> {
  const actor = await requireRole('editor')
  const parsed = newPageSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? INVALID }

  let id: string
  try {
    id = await insertPage(actor, parsed.data)
  } catch (error) {
    return { error: explain(error) }
  }
  revalidatePath('/manage/cms', 'page')
  redirect(`/manage/cms/${id}/edit`)
}

export async function updatePage(id: string, input: unknown): Promise<Result> {
  const actor = await requireRole('editor')
  const pageId = idSchema.safeParse(id)
  const parsed = pageChangesSchema.safeParse(input)
  if (!pageId.success) return { error: INVALID }
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? INVALID }

  try {
    if (!(await savePage(actor, pageId.data, parsed.data))) return { error: 'Page introuvable.' }
  } catch (error) {
    return { error: explain(error) }
  }
  revalidatePath('/', 'layout')
  return { error: null }
}

export async function deletePage(id: string): Promise<Result> {
  const actor = await requireRole('editor')
  const pageId = idSchema.safeParse(id)
  if (!pageId.success) return { error: INVALID }

  await archivePage(actor, pageId.data)
  revalidatePath('/', 'layout')
  return { error: null }
}
