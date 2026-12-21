'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { sectionContentSchema } from '@/lib/cms/schemas'
import { idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { findSectionType, saveSectionContent, setSectionVisibility } from '@/server/content'

type Result = { error: string | null }

export async function updateSection(id: string, content: unknown): Promise<Result> {
  const actor = await requireRole('editor')
  const sectionId = idSchema.safeParse(id)
  const type = sectionId.success ? await findSectionType(actor, sectionId.data) : null
  if (!sectionId.success || !type) return { error: 'Section introuvable.' }

  // Un contenu incomplet faisait disparaître la section du site, sans message.
  const parsed = sectionContentSchema(type).safeParse(content)
  if (!parsed.success) {
    const [issue] = parsed.error.issues
    return { error: `Contenu invalide (${issue?.path.join('.')}) : ${issue?.message}` }
  }

  await saveSectionContent(actor, sectionId.data, parsed.data)
  revalidatePath('/', 'layout')
  return { error: null }
}

export async function toggleSectionVisibility(id: string, visible: boolean): Promise<Result> {
  const actor = await requireRole('editor')
  const parsed = z.tuple([idSchema, z.boolean()]).safeParse([id, visible])
  if (!parsed.success) return { error: 'Données invalides.' }

  await setSectionVisibility(actor, ...parsed.data)
  revalidatePath('/', 'layout')
  return { error: null }
}
