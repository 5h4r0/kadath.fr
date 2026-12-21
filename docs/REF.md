# Référence — recettes de kadath.fr

## Lire ou écrire en base

Une fonction dans `src/server/`, colonnes explicites, valeurs en paramètres :

```ts
export const listClients = (_actor: Actor<'admin'>) =>
  query<Client>('SELECT id, email FROM clients WHERE deleted_at IS NULL')
```

Les dates arrivent en chaînes, les montants (`numeric`) aussi.

## Ajouter une action du back-office

1. Dans `src/app/actions/`, commencer par `requireRole`, puis valider avec Zod :

```ts
export async function archiveClientAction(id: string) {
  const actor = await requireRole('admin')
  const clientId = idSchema.safeParse(id)
  if (!clientId.success) return { error: 'Données invalides.' }
  await archiveClient(actor, clientId.data)
}
```

2. La classer dans `tests/access.test.ts`.

`requireRole` et `redirect` lèvent une exception : ne pas les mettre dans un `try`.

## Changer le schéma

Ajouter `db/migrations/002_….sql`, puis `pnpm db migrate`. Ne jamais modifier une
migration déjà appliquée en ligne.

## Conventions

- Suppression douce : `deleted_at`, jamais de `DELETE` sur clients, projets, factures.
- Les identifiants se valident avec `z.guid()` : ceux du contenu de départ ne suivent
  pas la norme UUID.
- Interface : Tailwind sur la vitrine, composants de `src/components/ui/` au back-office.
