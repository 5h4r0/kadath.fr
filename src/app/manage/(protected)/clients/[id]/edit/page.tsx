import { notFound } from 'next/navigation'
import { ClientForm } from '@/components/admin/ClientForm'
import { idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { findClient } from '@/server/customers'

interface Props {
  params: Promise<{ id: string }>
}

export const dynamic = 'force-dynamic'

export default async function EditClientPage({ params }: Props) {
  const { id } = await params
  const actor = await requireRole('admin')
  const client = idSchema.safeParse(id).success ? await findClient(actor, id) : null
  if (!client) notFound()

  return (
    <div className="max-w-2xl space-y-8">
      <div className="space-y-1">
        <a href={`/manage/clients/${id}`} className="text-sm text-[#666666] hover:text-tt-accent">
          ← Fiche client
        </a>
        <h1 className="text-2xl font-light text-white">Modifier le client</h1>
      </div>
      <ClientForm initial={client} />
    </div>
  )
}
