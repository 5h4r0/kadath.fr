# Mise en ligne de kadath.fr sur le VPS

> **Pas encore faite.** Les commandes de base, de comptes et l'image ont été essayées le
> 21/12/2026 en local, sur une copie du montage du VPS. Chaque étape qui écrit sur le
> serveur, change le DNS ou pousse sur GitHub demande l'accord de Steph.

L'image est construite sur le poste : le VPS manquerait de mémoire. Le VPS a déjà
Docker, le proxy Caddy commun et le PostgreSQL de Le Nécessaire (voir `deploy/README.md`
du dépôt lenecessaire.fr).

## ⚠️ Avant de pousser quoi que ce soit

Firebase redéploie au push : `main` d'après l'ancienne doc, peut-être aussi `dev`. Ce
code n'y fonctionnerait pas, et **le retour arrière compte sur Firebase**. Tant que la
bascule n'est pas confirmée, désactiver le déploiement automatique dans la console
Firebase (App Hosting → réglages du backend), ou ne fusionner ni sur `dev` ni sur `main`.

## 1. Préparer le VPS (une fois)

**Ajouter 1 Go de swap.** Si tous les conteneurs atteignaient leur plafond, il
manquerait environ 160 Mo. Le mot de passe `sudo` est dans Bitwarden :

```bash
ssh -t vps 'sudo sh -c "fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo \"/swapfile none swap sw 0 0\" >> /etc/fstab && sysctl -w vm.swappiness=10 && echo vm.swappiness=10 > /etc/sysctl.d/60-swap.conf"'
```

**Créer le dossier et les réglages.** Les mots de passe sont tirés sur place, jamais
affichés :

```bash
ssh vps 'mkdir -p -m 700 ~/kadath && cd ~/kadath && umask 077 && printf "DATABASE_URL=postgresql://kadath:%s@lenecessaire-db-1:5432/kadath\nSMTP_HOST=smtp.ionos.fr\nSMTP_PORT=465\nSMTP_USER=\nSMTP_PASSWORD=\nTURNSTILE_SECRET_KEY=\n" "$(openssl rand -hex 24)" > kadath.env'
```

Compléter ensuite `SMTP_*` et `TURNSTILE_SECRET_KEY` à la main (la vraie clé est dans le
tableau de bord Cloudflare, où `kadath.fr` doit être un domaine autorisé) :

```bash
ssh -t vps 'nano ~/kadath/kadath.env'
```

**Créer la base et son utilisateur** :

```bash
scp deploy/vps/compose.yaml deploy/vps/create-database.sql vps:kadath/
```

```bash
ssh vps 'cd ~/kadath && pass=$(sed -n "s#^DATABASE_URL=postgresql://kadath:\([^@]*\)@.*#\1#p" kadath.env) && docker exec -i lenecessaire-db-1 psql -U lenecessaire -v ON_ERROR_STOP=1 -v password="$pass" < create-database.sql'
```

## 2. Construire et envoyer l'image

`latest` devient `previous`, pour revenir en arrière.

```bash
pnpm test && pnpm build && docker build -t kadath:latest .
```

```bash
ssh vps 'docker image inspect kadath:latest >/dev/null 2>&1 && docker tag kadath:latest kadath:previous || true' && docker save kadath:latest | gzip | ssh vps 'gunzip | docker load'
```

## 3. Base, comptes, démarrage

```bash
ssh vps 'cd ~/kadath && docker compose run --rm app node scripts/db.mjs migrate'
```

La première fois seulement, ajouter le contenu de départ, puis les données de l'ancienne
base Supabase :

```bash
ssh vps 'cd ~/kadath && docker compose run --rm app node scripts/db.mjs seed'
```

```bash
ssh vps 'docker exec -i lenecessaire-db-1 psql -U lenecessaire -d kadath -q' < ~/kadath-supabase-export/import.sql
```

`import.sql` reprend les mentions légales, la politique de confidentialité et les 26
messages de contact, puis retire les clients, projets et factures d'exemple. Il peut être
relancé sans doublon. Ce dossier n'existe que sur le poste de Steph et contient des
données personnelles : **jamais dans un dépôt**.

Créer le compte. Le mot de passe s'affiche une seule fois :

```bash
ssh -t vps 'cd ~/kadath && docker compose run --rm app node scripts/user.mjs adresse@exemple.fr admin'
```

```bash
ssh vps 'cd ~/kadath && docker compose up -d && sleep 5 && docker compose ps && free -m'
```

Essayer avant le DNS, sans rien exposer :

```bash
ssh vps 'docker run --rm --network proxy curlimages/curl -s -o /dev/null -w "%{http_code} %{time_total}s\n" http://kadath-app-1:3000/fr'
```

## 4. Bascule (première mise en ligne)

1. **La veille**, chez IONOS : durée de vie (TTL) des enregistrements `A` de `@`, `www`
   et `manage` à 300 s. Noter leurs valeurs actuelles, pour le retour arrière.
2. Dans le dépôt lenecessaire.fr, ajouter les blocs de
   [deploy/vps/Caddyfile](deploy/vps/Caddyfile) à `deploy/proxy/Caddyfile`, et la ligne
   `dump lenecessaire-db-1 lenecessaire kadath` à `deploy/vps/bin/backup.sh`. **Sans
   elle, kadath.fr n'est pas sauvegardé.** Ajouter aussi kadath.fr à `watch.yml`.
3. Changer les `A` de `@`, `www` et `manage` vers l'adresse du VPS. **Ne pas toucher aux
   `MX` ni aux `TXT`** : ce sont les e-mails. Même changement pour `thinktwice` dans la
   zone de sokol.fr : le même site répond aux deux adresses, sans redirection. Attendre que l'adresse du VPS réponde :

```bash
getent ahostsv4 kadath.fr www.kadath.fr manage.kadath.fr thinktwice.sokol.fr
```

4. Envoyer le Caddyfile et recharger Caddy (procédure « Modifier le proxy » de
   lenecessaire.fr). Il obtient les certificats à ce moment-là : quelques minutes de
   coupure possibles, car les navigateurs exigent HTTPS sur ce domaine.
5. Contrôler, sharo.fr et les démos compris :

```bash
for u in https://kadath.fr/fr https://kadath.fr/manage https://www.kadath.fr/fr https://thinktwice.sokol.fr/fr https://sharo.fr/ https://demo-macon.lenecessaire.fr/; do curl -s -o /dev/null -w "%{http_code} %{redirect_url} $u\n" "$u"; done
```

   Puis à la main : connexion, modification d'une section, envoi du formulaire de contact.

## Revenir en arrière

- **Version précédente**, si la base n'a pas changé de schéma :

```bash
ssh vps 'cd ~/kadath && TAG=previous docker compose up -d'
```

- **Avant la bascule complète** : remettre les anciennes adresses `A`. Firebase reprend
  en 5 minutes environ. Les changements faits entre-temps sur le VPS n'y seront pas.

Garder Firebase, Supabase et `~/kadath-supabase-export` au moins 2 semaines, puis les supprimer avec l'accord de
Steph.

## Mettre à jour ensuite

Étapes 2 et 3 (`migrate`, puis `up -d`). Coupure de quelques secondes.
