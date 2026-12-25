# BailleurNet, le front

Le site de BailleurNet : des meublés à la nuit et des logements au mois, à Yaoundé. Angular 22, rendu côté serveur, en français et en anglais.

## Lancer en local

Il faut Node 24, et l'API (`baill-back`) lancée sur le port 8010 avec les annonces de démonstration (`php artisan migrate --seed`) et `FRONTEND_URL=http://127.0.0.1:4200` dans son `.env` : voir son README.

```bash
npm ci
npm start
```

Ouvrir http://127.0.0.1:4200, et pas `localhost` : le cookie de session de l'API n'est envoyé qu'à cette adresse.

Le site en anglais : `npm run start:en`, à la même adresse.

## Tests

```bash
npm test
npm run test:scripts
npm run e2e
```

- `npm test` : les tests unitaires (Vitest).
- `npm run test:scripts` : les tests des scripts de `scripts/`.
- `npm run e2e` : les parcours de bout en bout (Playwright). Ils lancent leur propre API sur le port 8012, avec la base `baill_e2e` vidée à chaque fois, et le front sur le port 4300.

## Traductions

Les textes sont écrits en français dans le code et marqués pour la traduction. Après un changement de texte :

```bash
npm run i18n
```

Puis compléter `src/locale/messages.en.json` : le script dit quelles traductions manquent et lesquelles ne servent plus.

## Rendu côté serveur

```bash
npm run build
npm run serve:ssr
```

Le serveur écoute alors sur http://127.0.0.1:4000.

## Variables du serveur

| Variable | Rôle | Par défaut |
| --- | --- | --- |
| `PORT` | Le port d'écoute. | `4000` |
| `API_URL_INTERNE` | L'adresse de l'API vue du serveur, sans `/api/v1` (`http://web` dans le docker-compose du back). | L'adresse publique du build (`BN_API_URL`). |
| `NG_ALLOWED_HOSTS` | Des noms d'hôte acceptés en plus de ceux du build, séparés par des virgules. | Aucun : le build accepte `localhost`, `127.0.0.1`, `bailleurnet.com` et `www.bailleurnet.com`. |
| `PROXIES_DE_CONFIANCE` | Les proxys dont on croit l'adresse du visiteur qu'ils transmettent, dans la syntaxe « trust proxy » d'Express. | `loopback, linklocal, uniquelocal` |

## Réglages au build

Dans `angular.json`, sous `define`, pour chaque configuration :

- `BN_API_URL` : l'adresse publique de l'API (`https://api.bailleurnet.com/api/v1` en production).
- `BN_SITE_URL` : l'adresse du site (`https://bailleurnet.com`), pour les liens canoniques, le plan du site et `robots.txt`.
- `BN_AIDE_WHATSAPP` : le numéro WhatsApp d'aide de l'équipe, par exemple `+237 6XX XX XX XX`. Il est vide pour l'instant, et les liens d'aide (pied de page, écran du code SMS, Mes annonces) n'apparaissent pas : **l'équipe doit le remplir** avant la mise en ligne.

## Docker

```bash
docker build -t bailleurnet-front:latest .
```

C'est l'image qu'attend le `docker-compose.prod.yml` du back (service `front`). Le serveur y tourne sous l'utilisateur `node`, écoute sur le port 4000, et Docker vérifie qu'il répond en lisant `/robots.txt`.

Pour l'essayer seule avec l'API locale, sur http://127.0.0.1:4310. Avec Docker Engine sous Linux :

```bash
docker run --rm --network host -e PORT=4310 -e API_URL_INTERNE=http://127.0.0.1:8010 bailleurnet-front:latest
```

Avec Docker Desktop, dont le réseau « host » est celui de sa machine virtuelle :

```bash
docker run --rm -p 127.0.0.1:4310:4310 -e PORT=4310 -e API_URL_INTERNE=http://host.docker.internal:8010 bailleurnet-front:latest
```

Le serveur rend alors les pages avec l'API locale ; dans le navigateur, le build de production appelle l'API publique (`BN_API_URL`).

## Ancienne application

L'ancien front est sur la branche `up-app` :

```bash
git switch up-app
npm ci
```

Relancer `npm ci` après chaque changement de branche : les dépendances ne sont pas les mêmes.
