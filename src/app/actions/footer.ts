'use server'

import { revalidatePath } from 'next/cache'
import { footerLinkSchema, idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { deleteFooterLink, insertFooterLink, setFooterLinkOrder } from '@/server/content'

export async function addFooterLink(formData: FormData): Promise<void> {
  const actor = await requireRole('editor')
  await insertFooterLink(actor, footerLinkSchema.parse(Object.fromEntries(formData)))
  revalidatePath('/', 'layout')
}

export async function removeFooterLink(id: string): Promise<void> {
  const actor = await requireRole('editor')
  await deleteFooterLink(actor, idSchema.parse(id))
  revalidatePath('/', 'layout')
}

export async function updateFooterLinkOrder(id: string, orderIndex: number): Promise<void> {
  const actor = await requireRole('editor')
  await setFooterLinkOrder(
    actor,
    idSchema.parse(id),
    footerLinkSchema.shape.order_index.parse(orderIndex),
  )
  revalidatePath('/', 'layout')
}
