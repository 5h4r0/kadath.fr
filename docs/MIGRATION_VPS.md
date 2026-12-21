# Migration de kadath.fr vers le VPS

> **Statut : plan validé par Steph le 21/12/2026, site en ligne sur le
> VPS le même jour** (voir `DEPLOY.md`). Export du 21/12/2026 : les clients, projets et factures
> en ligne étaient ceux d'exemple ; seuls 2 textes et 26 messages sont repris. Le constat décrit
> l'ancienne version, `dev` de `60073f0` à `4bf2c36`.

But : sortir de Firebase App Hosting et de Supabase. Le site garde l'adresse
kadath.fr et tourne dans Docker sur le VPS, derrière le proxy Caddy commun.

## À décider

| # | Question | Proposition | Pourquoi |
|---|---|---|---|
| 1 | Garder les tables et les flux que le code n'utilise pas ? | Non, les retirer | Moins de code, moins de droits à vérifier. L'historique Git les conserve. |
| 2 | Que devient thinktwice.sokol.fr, servi par la même application ? | **Servir le même site aux deux adresses, sans redirection** (choix de Steph, 21/12/2026) | Il s'arrêtera avec Firebase. Aujourd'hui, c'est l'adresse principale déclarée aux moteurs de recherche. |
| 3 | PostgreSQL partagé ou à part ? | Partager celui de Le Nécessaire, avec une base et un utilisateur dédiés | Pas de second serveur en mémoire (30 Mo constatés, 256 Mo de plafond). |
| 4 | Ajouter 1 Go de swap au VPS ? | Oui, avant la mise en ligne | Si tous les conteneurs atteignaient leur plafond, la mémoire ne suffirait pas. Demande `sudo`, donc Steph. |

## 1. Ce qui dépend de Supabase

35 fichiers de `src/` le mentionnent, pour un usage réel plus réduit que prévu.

| Service | Usage réel | Remplacement |
|---|---|---|
| Base | 9 tables lues ou écrites, sur 23 | PostgreSQL, requêtes paramétrées avec `pg` |
| Auth | Connexion et déconnexion par mot de passe, liens d'invitation et de réinitialisation | Sessions maison |
| Storage | **Aucun appel dans le code.** Les images sont dans `public/` | Rien à écrire |
| RLS | 49 règles : **seule protection des actions serveur** | Contrôle du rôle dans chaque action et chaque page |
| Hors Supabase | Upstash (limite d'envois) | Une table `rate_limits` |

- **Tables utilisées** : `admin_users`, `cms_pages`, `page_sections`, `settings`,
  `footer_legal_links`, `clients`, `projects`, `invoices`, `contact_messages`.
- **Tables sans aucun usage** : `tags`, `pages_tags`, `pages_linked`,
  `cms_page_revisions`, `quotes`, `quote_lines`, `invoice_lines`, `payments`,
  `project_images`, `messages`, `attachments`, `message_reads`, `consents`,
  `numbering_counters`.
- **Il n'y a pas de boutique** : `src/lib/stripe/index.ts` n'est importé nulle part.
  Il n'y a ni paiement, ni webhook, ni page d'espace client (`(customer)` est vide).

### Défauts à corriger au passage

1. **Les actions serveur ne vérifient pas qui les appelle** (`cms.ts`,
   `sections.ts`, `clients.ts`, `footer/actions.ts`). Sans RLS, n'importe qui
   pourrait modifier le site : à traiter avant toute autre chose.
2. **`tiptapToHtml` n'échappe pas le texte**, et rien ne le nettoie à
   l'enregistrement, contrairement à ce qu'annonce un commentaire de la page.
   Du code écrit dans une page CMS s'exécuterait chez les visiteurs.
3. **Fuite de mémoire** : chaque page publique crée des clients Supabase dont le
   minuteur ne s'arrête jamais. Elle disparaît avec Supabase (voir § 4).
4. `AuthForm` écrit l'e-mail saisi et la longueur du mot de passe dans la console.
5. Les droits diffèrent de `ARCH.md` : un éditeur peut lire et modifier les
   clients et lire les factures, alors qu'il est censé n'avoir que le CMS.

## 2. Périmètre

| Gardé | Retiré | Reporté |
|---|---|---|
| Vitrine fr/en, pages CMS, contact, sitemap | Storage, Stripe, Upstash, clé `service_role` | Espace client |
| Back-office : CMS, footer, clients, projets, factures | Pages `/[locale]/auth/*`, invitations par lien | Devis, paiements, messagerie, PDF |
| Turnstile, e-mails par la boîte IONOS, CookieYes | 14 tables inutilisées, recherche plein texte | Double authentification |

Un mot de passe oublié se change par un script lancé sur le VPS : avec un ou deux
comptes, un parcours par e-mail n'apporterait qu'une porte d'entrée de plus.

## 3. Données

Le projet Supabase était en pause ; Steph l'a restauré le 21/12/2026. **Il faut
l'exporter maintenant**, avant une nouvelle mise en pause.

1. Steph récupère la chaîne de connexion (bouton *Connect* du tableau de bord) et la
   place dans un fichier local ignoré par Git, jamais dans la conversation.
2. Export complet avec `pg_dump` des schémas `public` et `auth`, rangé hors du dépôt,
   qui est public. Contrôle des fichiers des 4 buckets, probablement vides.
3. Comparaison avec `supabase/seed.sql` pour repérer ce qui a changé en ligne.
4. Import dans les 9 tables utiles, selon les écarts ci-dessous. Les comptes sont recréés avec un nouveau mot de
   passe : ceux de `seed.sql` sont publics et ne doivent servir qu'en local.

**La base en ligne n'est pas celle du dépôt** (lecture publique du 21/12/2026) :
- la page d'accueil s'y appelle `accueil`, alors que le code cherche `homepage` ;
- elle n'a qu'une section visible, `references_slider`, sur les 11 attendues ;
- la table `footer_legal_links` n'existe pas.

L'accueil en ligne vient donc du contenu de secours du code, même quand Supabase
répond. On part ainsi du schéma et des 11 sections du dépôt, après comparaison avec
`homepage-fallback.ts`, et on reprend de l'export les textes des pages (les mentions
légales ont été modifiées le 26/06/2026), les clients, projets, factures et messages.

**Solution de repli vérifiée** : les 36 migrations et les deux fichiers `seed`
s'appliquent sans erreur sur un PostgreSQL 16 nu (schémas `auth` et `storage`
simulés). On retrouve 23 tables, 6 pages et les 11 sections de l'accueil, en fr et
en. Seraient alors perdus les messages de contact et les changements faits en ligne.

## 4. Mémoire

Image Next.js `standalone` : 57 Mo d'application, 413 Mo avec Node. Construction :
14 s sur le poste, jamais sur le VPS. Mesures sous 20 connexions simultanées, sans
base (contenu de secours affiché) :

| Version | Plafond | Au repos | Sous charge |
|---|---|---|---|
| Code actuel | 320 Mo (Node limité à 192) | 40 Mo | **arrêt, mémoire de Node pleine** |
| Minuteurs coupés, cache Next à 8 Mo | 320 Mo (192) | 71 Mo | 149 Mo, pic à 237 Mo |
| Minuteurs coupés, cache Next à 8 Mo | 256 Mo (160) | 43 Mo | 117 Mo, pic à 129 Mo |

**Proposition : 256 Mo**, à remesurer avec la vraie base.

État du VPS : 1 833 Mo, 1 122 utilisés, environ 710 disponibles, aucun swap. En usage
courant, il resterait environ 560 Mo. Si tous les plafonds étaient atteints en même
temps, il manquerait environ 160 Mo : d'où le swap proposé. Plafonner aussi les trois
conteneurs de zombiezone est souhaitable, dans son propre dépôt.

## 5. Architecture proposée

- **Accès aux données** : `src/server/` réservé au serveur, `pg` (5 connexions au
  plus), colonnes explicites, contenu JSON validé par Zod. Pas d'ORM pour une
  trentaine de requêtes. Migrations en fichiers SQL, appliquées par un petit script.
- **Session** : jeton aléatoire de 32 octets dans un cookie `httpOnly`,
  `sameSite: strict`, `secure` en production, valable 7 jours. La base n'en garde que
  l'empreinte. Une déconnexion l'annule aussitôt, ce qu'un JWT ne permet pas.
- **Mots de passe** : `scrypt` de Node, sans dépendance à compiler. Même durée de
  réponse que le compte existe ou non, et essais limités par adresse et par compte.
- **Droits** : `requireRole()` au début de chaque action et de chaque page protégée.
  `proxy.ts` ne fait qu'une redirection de confort.

| Données | Public | Éditeur | Administrateur |
|---|---|---|---|
| Pages | publiées, date atteinte, non supprimées | tout | tout |
| Sections | visibles, non supprimées | tout | tout |
| Liens et mentions du footer | lecture | tout | tout |
| Autres réglages, clients, projets, factures | rien | rien | tout |
| Messages de contact | envoi par le formulaire | rien | lecture en base |
| Comptes et sessions | rien | rien | script seulement |

- **Contact** : l'adresse IP n'est plus enregistrée avec le message. La limite d'envois
  lit `X-Real-IP`, fixé par Caddy, car le visiteur peut falsifier `X-Forwarded-For`.
- **En-têtes** : la CSP perd `*.supabase.co`, Stripe et `unsafe-eval`.

### Tests

Le dépôt n'a aujourd'hui **aucun test**. À écrire, avec Vitest et un PostgreSQL jetable :
- chaque ligne du tableau des droits, pour les trois profils ;
- un inventaire des actions serveur : une action ajoutée sans être classée fait
  échouer le test, comme dans Le Nécessaire ;
- session (expiration, déconnexion, options du cookie), limite d'essais, texte piégé
  dans une page CMS ;
- parcours dans l'image Docker : pages publiques fr/en, connexion, modification d'une
  section, contact avec un faux serveur d'e-mails.

## 6. Étapes

| Étape | Contenu | Accord nécessaire |
|---|---|---|
| 0 | Export de Supabase | Steph fournit l'accès |
| 1 | Schéma, import, accès aux données | validation de ce plan |
| 2 | Sessions, droits, tests | — |
| 3 | Pages et actions branchées, Supabase retiré, défauts corrigés | — |
| 4 | Docker en local avec sa base, tests, mémoire remesurée | — |
| 5 | Procédure de mise en ligne, `CLAUDE.md`, `ARCH.md`, `REF.md`, `DEPLOY.md` | — |
| 6 | Installation sur le VPS, essai avant la bascule | **oui** |
| 7 | Bascule DNS | **oui** |
| 8 | Arrêt de Firebase et de Supabase, au moins 2 semaines plus tard | **oui** |

Tout se fait sur la branche `migration-vps`, dans un dossier séparé. Rien n'est poussé
sans accord : `CLAUDE.md` dit que `main` déploie, `DEPLOY.md` dit que c'est `dev`. À
vérifier dans la console Firebase avant l'étape 6.

### Bascule

1. La veille : abaisser à 300 s la durée de vie des enregistrements DNS.
2. Installer la base, l'application (`~/kadath`) et la sauvegarde nocturne, puis tester
   sur le VPS avant de toucher au DNS.
3. Changer les enregistrements `A` de `@`, `www` et `manage`, tous trois sur Firebase
   aujourd'hui. **Ne pas toucher aux `MX`** ni au SPF. `www` et `manage` renvoient une
   erreur 404 actuellement : `www` redirige vers kadath.fr, `manage` est abandonné.
4. Recharger Caddy, qui obtient alors le certificat. Coupure possible de quelques
   minutes : les navigateurs exigent HTTPS sur ce domaine (HSTS).
5. Contrôler kadath.fr, sharo.fr et les deux démos, et ajouter kadath.fr à la
   surveillance horaire.

### Retour arrière

Remettre les anciennes adresses `A` : effet en 5 minutes environ, puisque Firebase
reste en service. Si Supabase s'est remis en pause, Firebase affiche le contenu de
secours. Ce qui aura été modifié sur le VPS entre-temps ne sera pas dans Supabase.
