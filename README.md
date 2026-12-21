# kadath.fr

Site vitrine ThinkTwice (français et anglais) et son back-office : pages, sections de
l'accueil, liens du footer, clients, projets, factures. Next.js 16, PostgreSQL, Docker.

## Démarrer

```bash
pnpm install
cp .env.example .env.local
docker compose up -d db
pnpm db migrate
pnpm db seed
pnpm user toi@exemple.fr admin
pnpm dev
```

Le site est sur `http://localhost:3000`, le back-office sur `/manage`. `pnpm user`
affiche le mot de passe une seule fois ; relancé, il en tire un nouveau.

## Vérifier

```bash
pnpm type-check
pnpm check
pnpm test
```

Les tests recréent la base `kadath_test` à chaque lancement, sans toucher à la vôtre.
Pour essayer la vraie image, avec les limites de mémoire du VPS, sur le port 3200 :

```bash
pnpm build && docker compose --profile app up -d --build
```

## Réglages

| Fichier | Contenu | Versionné |
|---|---|---|
| `.env.development`, `.env.production` | réglages publics (`NEXT_PUBLIC_*`) | oui |
| `.env.example` | modèle de `.env.local`, sans secret | oui |
| `.env.local` | réglages privés du poste | **non** |
| `kadath.env` | réglages privés, sur le VPS | **non** |

Mise en ligne : [DEPLOY.md](DEPLOY.md). Architecture : [docs/ARCH.md](docs/ARCH.md).
