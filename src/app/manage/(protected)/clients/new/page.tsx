import { ClientForm } from '@/components/admin/ClientForm'
import { requireRole } from '@/server/access'

export default async function NewClientPage() {
  await requireRole('admin')

  return (
    <div className="max-w-2xl space-y-8">
      <div className="space-y-1">
        <a href="/manage/clients" className="text-sm text-[#666666] hover:text-tt-accent">
          ← Clients
        </a>
        <h1 className="text-2xl font-light text-white">Nouveau client</h1>
      </div>
      <ClientForm />
    </div>
  )
}
