# CLAUDE.md
> Contexte rapide pour Claude Code — référence de session

---

## thinktwice Project Overview

**kadath.fr** est une le site vitrine ThinkTwice et son backoffice, en Next.js 16 (App Router), PostgreSQL et Docker.

### Zones

| Zone             | URL                            | Description                         |
|------------------|--------------------------------|-------------------------------------|
| Site vitrine     | `kadath.fr/[locale]`           | Accueil, pages CMS, contact         |
| Backoffice       | `kadath.fr/manage`             | CMS, clients, projets, factures     |

### Documentation complète

| Fichier        | Rôle                                                                    |
|----------------|-------------------------------------------------------------------------|
| `docs/ARCH.md` | Architecture complète + rationale                                       |
| `docs/REF.md`  | Recettes : requête, action, migration                                   |
| `DEPLOY.md`    | Mise en ligne sur le VPS, retour arrière                                |

Les conventions communes à tous les projets Node/TypeScript (interdiction de
`any` et de `SELECT *`, Zod sur les entrants, suppression douce, convention de
commit avec emoji) sont dans le `CLAUDE.md` global, pas répétées ici.

---

## Commands

```bash
pnpm dev              # dev server (localhost:3000)
pnpm build            # production build
pnpm type-check       # TypeScript check
docker compose up -d db   # PostgreSQL local, requis par dev et test
pnpm db migrate       # puis `pnpm db seed` la première fois
pnpm user <email> admin   # crée un compte ou change son mot de passe
pnpm test             # Vitest, sur un vrai PostgreSQL (base kadath_test)
pnpm check            # Biome lint + format check (CI)
pnpm format           # Biome auto-format
```

Pre-commit : Husky exécute `pnpm type-check` + `pnpm lint-staged` (Biome) automatiquement.

---

## Architecture

- `src/server/` : base, sessions, droits. Réservé au serveur.
- `src/app/actions/` : toutes les actions serveur, et seulement là.
- `src/app/[locale]/(public)` : vitrine. `src/app/manage` : backoffice.
- Pages lues en base à chaque visite. Rien n'est produit à la construction : il n'y a
  pas de base à ce moment-là.

### I18n

- `fr` (défaut), `en` — segment `[locale]` App Router
- Config : `src/i18n/request.ts`
- Messages : `messages/fr.json` + `messages/en.json`

### Server vs Client Components

- **SC** — lecture en base, affichage. Zéro JS envoyé au client.
- **CC** — UI interactive uniquement.

### Droits et sessions

- **Toute page et toute action du backoffice commence par `requireRole('editor' | 'admin')`**
  (`src/server/access.ts`). Il n'y a plus de RLS : rien d'autre ne protège les données.
- Une nouvelle action se classe dans `tests/access.test.ts`, sinon le test échoue.
- Un éditeur n'a que le CMS ; clients, projets et factures sont à l'administrateur.
- `requireRole` et `redirect` lèvent une exception : jamais dans un `try`.
- Cookie `httpOnly`, `sameSite: strict`, `secure` en production ; session en base.

### Base

- Schéma : `db/migrations/`, source de vérité. Une migration appliquée ne se modifie plus.
- `pg` sans ORM : `query()` de `src/server/db.ts`, un seul pool. Ne jamais créer de
  client à chaque requête : la fuite de mémoire arrêtait l'ancienne version.
- Suppression douce (`deleted_at`), **obligatoire sur clients, projets et factures**.

### Forms & Validation

**Zod** — schémas dans `src/lib/utils/schemas.ts`.
```ts
const result = schema.safeParse(formData)
if (!result.success) return { error: result.error.flatten() }
```

### Texte riche TipTap

`src/lib/tiptap/tiptapToHtml.ts` échappe le texte et ne laisse sortir que les balises
prévues. Tout nouvel attribut (lien, image) doit y être contrôlé.

### UI Strategy

- **Site vitrine / portfolio** → Tailwind pur — design custom ThinkTwice (**Space Grotesk** + **Source Sans 3** via `next/font/google`). Helvetica Condensed disponible en woff2 dans `public/fonts/` pour élément ui & formulaires.
- **Backoffice ** → shadcn/ui — composants Radix accessibles, personnalisés Tailwind
- shadcn/ui n'est pas une dépendance externe — composants copiés dans `src/components/ui/`
- Composants existants : `button`, `input`, `textarea`, `label` — stylés avec tokens `tt-bg` / `tt-accent`
- **Exception formulaire contact** : shadcn/ui utilisé sur la vitrine pour ce formulaire (cohérence Radix/CVA déjà en place)

### Limites d'envois

`allowAttempt` (`src/server/rate-limit.ts`), en base. L'adresse vient de `X-Real-IP`,
fixé par Caddy ; ne pas lire `X-Forwarded-For`, que le visiteur peut inventer.

---

## Stack Decisions (ne pas revisiter sans raison forte)

- **Biome** — pas ESLint + Prettier
- **PNPM** — pas npm/yarn
- **PostgreSQL + `pg`** — base partagée avec Le Nécessaire sur le VPS, utilisateur dédié
- **Docker derrière Caddy** — image construite sur le poste, 256 Mo au plus
- **next-intl** — i18n App Router
- **Vitest** — pas Jest
- **Monolithe modulaire** — pas microservices
- **Cookies httpOnly** — pas localStorage
- **Soft delete** partout sur données financières
- **shadcn/ui** pour backoffice — Tailwind pur pour vitrine
- **TipTap** — pas Lexical

---

## Règles de développement (propres à ce projet)

- **Toujours travailler sur la branche `dev`** — jamais commiter sur `main` directement (`main` = production)
- Aucun compte ne se crée depuis le site : `pnpm user`
- Types inférés depuis Zod — pas de duplication manuelle

---

## Environment

| Fichier | Contenu | Versionné |
|---|---|---|
| `.env.development`, `.env.production` | `NEXT_PUBLIC_*` seulement | oui |
| `.env.example` | modèle de `.env.local`, **jamais de vraie valeur** : dépôt public | oui |
| `.env.local` | réglages privés, **aucun `NEXT_PUBLIC_*`** (il écraserait `.env.production` dans l'image) | non |

### Pending / horizon

- **En ligne sur le VPS depuis le 21/12/2026** (`DEPLOY.md`). Firebase et Supabase sont
  gardés comme retour arrière : ne pousser ni `main` ni `dev` avant d'avoir coupé le
  déploiement automatique de Firebase, qui remplacerait l'ancienne version.

- **CookieYes — identifiant à confirmer à la reprise du projet.** Le code
  utilise `ef1fc7682b16315dca7139faf311fc93` (repris de l'ancien code en dur,
  désormais dans `NEXT_PUBLIC_COOKIEYES_ID`). Un autre identifiant circule :
  `ca075d3de3f57eedb013bec0e6988855`. Vérifier dans le tableau de bord
  CookieYes lequel correspond à kadath.fr avant la prochaine mise en ligne de
  la bannière — avec le mauvais, elle chargera les réglages d'un autre site. Constat du
  21/12/2026 : CookieYes refuse de s'afficher hors de l'adresse enregistrée dans son compte.

- Section `contact` du CMS masquée : `/contact` affiche encore le contenu de secours.
- `@dnd-kit` drag-and-drop `order_index` — différé
- BUG-8 `contact@kadath.fr` bounce — mailbox non créée sur Ionos, forwarding à configurer
