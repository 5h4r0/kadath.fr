# Architecture de kadath.fr

Réécrit le 21/12/2026, à la sortie de Supabase et de Firebase. L'ancienne version, avec
l'espace client, les devis et le paiement prévus, est dans l'historique Git.

## Vue d'ensemble

```
visiteur → Caddy (certificats, X-Real-IP) → conteneur Next.js → PostgreSQL partagé
```

| Zone | Adresse | Accès |
|---|---|---|
| Vitrine | `/fr`, `/en`, `/fr/<slug>`, `/fr/contact` | tous |
| Back-office | `/manage`, sans préfixe de langue | éditeur, administrateur |

## Dossiers

- `src/server/` : base, sessions, droits. Réservé au serveur.
- `src/app/actions/` : toutes les actions serveur.
- `src/lib/` : schémas Zod, e-mails, Turnstile, rendu du texte riche.
- `db/migrations/` : schéma, un fichier par changement. `db/seed.sql` : contenu de départ.
- `scripts/` : base et comptes ; tournent en local et dans l'image.
- `deploy/vps/` : fichiers du serveur.

## Droits

Supabase appliquait des règles en base (RLS). Elles sont maintenant dans
`src/server/access.ts` :

- chaque page et chaque action du back-office commence par `requireRole('editor')` ou
  `requireRole('admin')`, qui redirige si le rôle ne suffit pas ;
- les fonctions de `content.ts` et `customers.ts` exigent le résultat de cet appel
  (`Actor`) : l'oublier ne compile pas ;
- `src/proxy.ts` renvoie vers la connexion sans cookie, par confort. Il ne protège rien.

| Données | Public | Éditeur | Administrateur |
|---|---|---|---|
| Pages, sections, liens du footer | publiés et visibles | tout | tout |
| Clients, projets, factures | rien | rien | tout |
| Messages de contact | envoi | rien | en base |
| Comptes | rien | rien | `scripts/user.ts` |

`tests/access.test.ts` appelle chaque action avec les trois profils et échoue si une
action n'y est pas classée.

## Sessions

Cookie `kadath_session` : `httpOnly`, `sameSite: strict`, `secure` en production,
7 jours. Il porte un jeton aléatoire, dont la base ne garde que l'empreinte. Compte et
rôle sont relus à chaque requête : fermer un compte ou une session agit aussitôt, ce
qu'un JWT ne permet pas. Mots de passe hachés avec `scrypt`, fourni par Node.

Connexion limitée à 10 essais par adresse et 30 par compte, en 15 minutes. L'adresse
vient de `X-Real-IP`, fixé par Caddy : `X-Forwarded-For` se falsifie.

## Contenu

- L'accueil est la page `homepage` et ses `page_sections`, en `{ fr, en }`. Sans base ou
  sans cette page, `src/lib/homepage-fallback.ts` prend le relais ; il sert aussi de
  contenu de départ. Les autres pages renvoient alors une erreur.
- Le contenu d'une section est validé à l'enregistrement (`src/lib/cms/schemas.ts`).
- Les pages libres viennent de TipTap. `tiptapToHtml` échappe le texte et ne laisse
  sortir que les balises prévues.
- Les pages sont lues en base à chaque visite. Rien n'est produit à la construction :
  il n'y a pas de base à ce moment-là.

## Contact

Zod → limite de 5 envois en 10 minutes → Turnstile → enregistrement → e-mails par la
boîte IONOS. Base injoignable : le message part quand même par e-mail. L'adresse IP
n'est pas gardée avec le message.

## Mémoire

Plafond de 256 Mo, dont 160 pour Node. Mesuré le 21/12/2026 sous 20 connexions
simultanées : 149 Mo stables, 158 au plus haut. Le cache de Next est réduit à 8 Mo.
Un client créé à chaque requête (base, API) peut fuir : c'est ce qui arrêtait
l'ancienne version. Le garder unique, comme dans `src/server/db.ts`.

## Choix écartés

- **ORM** : une trentaine de requêtes, `pg` suffit.
- **Espace client, devis, paiements, messagerie, fichiers** : prévus, jamais codés ;
  leurs tables sont retirées.
- **Réinitialisation du mot de passe par e-mail** : un ou deux comptes, `pnpm user` suffit.
