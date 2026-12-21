import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { requireRole } from '@/server/access'
import { listClients } from '@/server/customers'

export const dynamic = 'force-dynamic'

export default async function ClientsPage() {
  const clients = await listClients(await requireRole('admin'))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-light text-white">Clients</h1>
        <a
          href="/manage/clients/new"
          className="rounded-sm bg-tt-accent px-3 py-1.5 text-sm font-medium text-black hover:opacity-90"
        >
          Nouveau client
        </a>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Créé le</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-[#666666]">
                Aucun client
              </TableCell>
            </TableRow>
          )}
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="text-white">
                {[client.first_name, client.last_name].filter(Boolean).join(' ') || '—'}
              </TableCell>
              <TableCell className="text-[#cccccc]">{client.email}</TableCell>
              <TableCell>
                <StatusBadge status={client.status} />
              </TableCell>
              <TableCell className="text-[#999999]">
                {new Date(client.created_at).toLocaleDateString('fr-FR')}
              </TableCell>
              <TableCell className="text-right">
                <a
                  href={`/manage/clients/${client.id}/edit`}
                  className="text-xs text-[#666666] hover:text-tt-accent"
                >
                  Éditer
                </a>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

const STATUS_STYLES: Record<string, string> = {
  prospect: 'bg-[#2a2a2a] text-[#aaaaaa]',
  active: 'bg-[#1a3a2a] text-[#4caf82]',
  inactive: 'bg-[#2a2a2a] text-[#666666]',
  archived: 'bg-[#1a1a1a] text-[#555555]',
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block rounded-sm px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? STATUS_STYLES.inactive}`}
    >
      {status}
    </span>
  )
}
