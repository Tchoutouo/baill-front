# BailleurNet, projet 1 : plan du front (baill-front)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** remplacer l'app Angular 18 de `baill-front` par une app Angular 22 neuve : accueil, recherche en une phrase, résultats avec la carte des quartiers, fiche et contact WhatsApp, favoris, publication en cinq étapes, suivi des annonces et pages de l'équipe. Les pages publiques sont rendues côté serveur ; l'app est installable, en français et en anglais.

**Architecture :** une app autonome, sans zone.js, générée par `ng new --ssr` à la racine du dépôt, sur la branche `refonte/projet-1`. Un seul serveur Express (`src/server.ts`) rend les pages publiques dans les deux langues : le français à la racine, l'anglais sous `/en/`. L'espace bailleur et les pages de l'équipe sont rendus dans le navigateur. L'état vit dans des signaux et des services. Les appels passent par des services d'API typés selon le contrat du plan du back. Les règles qui se testent seules (prix, dates, téléphone, message WhatsApp, filtres de l'adresse, carte) sont des fonctions pures dans `src/app/regles/`.

**Tech Stack :** Angular 22.3 (`@angular/core` 22.3.4 ; `@angular/cli`, `@angular/build` et `@angular/ssr` 22.3.2), TypeScript 6.0, `@angular/localize`, `@angular/service-worker`, Signal Forms (`@angular/forms/signals`), Vitest (livré avec Angular, sous jsdom), Express 5, `compression` 1.8.2, Playwright 1.66.1, `@axe-core/playwright` 4.14.1, Lighthouse 13.9.1, polices Gabarito et Figtree (fichiers de `@fontsource-variable` 5.3.1, copiés dans le site), Node 24, Docker.

**Spec :** `docs/superpowers/specs/2026-12-25-bailleurnet-projet-1-design.md`, à la racine du dossier `baill`, copiée dans ce dépôt à la tâche 1. Maquettes : `.superpowers/brainstorm/389402-1798151562/content/{accueil-complet,parcours-recherche,fiche-annonce,espace-bailleur}.html`, à la racine du dossier `baill`. Le contrat de l'API est la partie « Contrat de l'API » de `docs/superpowers/plans/2026-12-25-bailleurnet-projet-1-back.md` (le « plan du back ») : il fait foi pour les routes, les champs et les codes d'erreur.

Toutes les commandes se lancent dans `/home/yvaltt/Documents/Projects/baill/baill-front`.

## Global Constraints

- Versions exactes dans `package.json` : `@angular/*` en 22.3.4, sauf `@angular/cli`, `@angular/build` et `@angular/ssr` en 22.3.2 ; TypeScript 6.0 ; Node 24.15 ou plus (le poste local a Node 24.19).
- Aucune de ces dépendances : Bootstrap, jQuery, Angular Material, FontAwesome, axios, country-state-city, ni bibliothèque de composants, de carte ou d'état. Aucun script ni aucune police d'un autre site (publicité, mesure d'audience, cartes, CDN).
- Branche `refonte/projet-1`, partie de `up-app`. Un commit à chaque étape « Commit », message en français ; rien n'est poussé.
- Le plan du back est exécuté avant celui-ci. En local, l'API tourne sur `http://127.0.0.1:8010` avec la démonstration (`php artisan migrate:fresh --seed` dans `baill-back`), et le `.env` du back contient `FRONTEND_URL=http://127.0.0.1:4200,http://localhost:4200`. Le front s'ouvre par `http://127.0.0.1:4200` : même hôte que l'API, pour que le cookie de session (SameSite Lax) suive les requêtes.
- App autonome et sans zone.js ; signaux pour l'état ; `ChangeDetectionStrategy.OnPush` sur chaque composant ; `inject()` plutôt que des paramètres de constructeur. Préfixe des composants : `bn-`.
- Rendu côté serveur : accueil, résultats, fiches, pages de quartier, pages simples et page introuvable. Rendu dans le navigateur : favoris, publier, connexion, compte, équipe, lien de confirmation. Aucune page pré-rendue au build, car elle appellerait l'API pendant la construction.
- Langues : français à la racine, anglais sous `/en/`, avec `@angular/localize`. Chaque texte de l'interface a un identifiant explicite : `i18n="@@zone.nom"` dans les gabarits, `` $localize`:@@zone.nom:…` `` dans le code. Une tâche qui ajoute des textes lance `npm run i18n` et complète `src/locale/messages.en.json` ; le build de production échoue sinon (`i18nMissingTranslation: "error"`). Le contenu des annonces n'est pas traduit. Les textes anglais de l'ancienne app (`git show up-app:src/assets/i18n/en.json`) peuvent servir de base.
- Formats : tout montant passe par `prix()` (tâche 5). En français, « 25 000 FCFA » s'écrit avec l'espace fine insécable U+202F entre les milliers et l'espace insécable U+00A0 avant « FCFA » ; en anglais, « 25,000 FCFA ». Les dates se calculent dans le fuseau de Yaoundé (`+0100`).
- Design : couleurs, polices, rayons et ombre des maquettes en variables CSS (tâche 3) ; icônes en SVG reprises des maquettes ; mise en page téléphone sous 900 px de large, ordinateur à partir de 900 px. Les maquettes font foi pour la mise en page et les textes, sauf les écarts listés plus bas.
- Règles de confiance : jamais « Vérifié », « libre ce week-end » ni « sans intermédiaire » ; jamais l'adresse exacte ; le numéro du bailleur n'est jamais dans une page, il est demandé à l'API au moment du geste ; chaque carte et chaque fiche disent Propriétaire ou Agent.
- Accessibilité AA : contrastes, tout au clavier, focus visible (`:focus-visible`), un libellé pour chaque champ et chaque bouton d'icône, `prefers-reduced-motion` respecté. Les panneaux et feuilles sont des `<dialog>` ouverts par `showModal()`, qui gardent le focus et se ferment par Échap.
- Performance : au plus 200 000 octets de JavaScript compressé en gzip au premier chargement de l'accueil ; Lighthouse mobile d'au moins 90 en performance sur l'accueil, les résultats et une fiche ; LCP sous 2 500 ms. Chaque page est chargée à la demande (`loadComponent`).
- Images : `srcset` construit depuis `photo.sizes`, attribut `sizes` adapté, `width` et `height` donnés, `loading="lazy"` hors du premier écran, `fetchpriority="high"` pour la photo principale d'une fiche, couleur `photo.color` en fond en attendant.
- Stockage sur le téléphone, toujours par `Stockage` (tâche 2), qui ne fait rien sur le serveur et résiste au mode privé et au quota plein : `bn.favoris`, `bn.hors-ligne`, `bn.brouillon`, `bn.session`, `bn.installer` en localStorage ; `bn.vues` et `bn.confirme` en sessionStorage.
- Tests unitaires avec Vitest par `npm test` (`ng test --no-watch`, en français) ; parcours de bout en bout avec Playwright (tâche 21). Les exemples d'assertions écrivent les espaces spéciales en clair : `'25\u202f000\u00a0FCFA'`.
- Écarts assumés par rapport aux maquettes :
  1. pas de pastille « Vérifié » : elle attend le projet 3 ;
  2. résultats « les plus récentes d'abord » (conception 5.1), pas « les moins chères d'abord » ;
  3. ni rangée « Meublés libres ce week-end » ni sous-ligne « Annonces vérifiées » (`parcours-recherche.html`) : on garde les textes de `accueil-complet.html` ;
  4. ni nombre de voyageurs ni nombre de pièces, que l'API ne porte pas ; l'exemple « Appartement 2 chambres à Odza avec forage » devient « Appartement à Odza avec forage » ;
  5. code de connexion à 6 chiffres (la maquette en montre 4) ;
  6. carte : chaque pastille donne la médiane du quartier, pas un prix « pour votre recherche » ; légende de la tâche 10 ; sur téléphone, la carte montre les 13 quartiers (la maquette en coupe 5) ;
  7. fiche : « L'adresse exacte vous est donnée par le propriétaire » (ou « par l'agent ») et « C'est le propriétaire (ou l'agent) qui confirme si les dates sont libres. », sans accord au féminin ;
  8. message WhatsApp sans accord de genre (« le logement », titre court) ;
  9. pied de page : les 13 quartiers de la carte, venus de l'API (la maquette en montre 12, sans Tsinga) ;
  10. ligne des résultats : « 14 annonces, les plus récentes d'abord » au lieu de « 14 chambres modernes à Melen ».

## Contrat de l'API

Le contrat est celui du plan du back ; `src/app/api/modeles.ts` (tâche 2) en reprend les types. Routes utilisées et tâche qui les branche :

| Routes | Tâches |
|---|---|
| `GET /villes/yaounde/quartiers`, `GET /equipements` | 2 (référentiel), puis 3, 8, 9, 10, 17 |
| `GET /villes/yaounde/quartiers/{slug}` | 13 |
| `POST /recherche/comprendre` | 7 |
| `GET /annonces`, `GET /annonces/lot` | 8, 9, 13 |
| `GET /annonces/{ref}`, `/similaires`, `POST /vue` | 11 |
| `POST /annonces/{ref}/contact`, `POST /annonces/{ref}/signalements` | 12 |
| `GET /plan-du-site` | 4 |
| `POST /auth/code`, `/auth/verifier`, `/auth/deconnexion`, `GET` et `PATCH /moi` | 15 |
| `POST /photos`, `GET /photos/{token}` | 16 |
| `/bailleur/annonces…` | 17, 18 |
| `GET` et `POST /confirmation/{token}` | 18 |
| `/equipe/…` | 19 |

Le front envoie le cookie seulement là où il sert (tâche 2) : les GET publics partent sans cookie, pour profiter du cache HTTP et du cache de transfert du rendu serveur.

## Review Focus

1. **API lente ou arrêtée pendant le rendu côté serveur.** Attendu : chaque appel du serveur de rendu abandonne au bout de 4 secondes ; l'accueil s'affiche sans ses rangées ; les résultats et la fiche montrent un message avec « Réessayer » et répondent 503, jamais 200 avec une page vide, ni 404 pour une annonce qui existe. Tests aux tâches 2, 8, 9 et 11.
2. **Numéro tapé de toutes les façons.** « 6 99 12 34 56 », « +237 699-12-34-56 », « 00237699123456 », un fixe donné pour WhatsApp, 8 chiffres, un numéro français. Attendu : le même résultat que `Telephone::normaliser` du back, un message clair sous le champ, et aucun appel à l'API avec un numéro refusé. Tests aux tâches 5, 12, 15 et 17.
3. **Session expirée ou absente au moment d'envoyer l'annonce.** Attendu : un 401 à l'envoi ouvre la feuille du code ; une fois le code saisi, l'envoi repart tout seul avec les mêmes données ; rien n'est perdu. Tests aux tâches 17 et 18.
4. **Photos interrompues, ou page rechargée pendant la publication.** Coupure réseau, onglet fermé, photo refusée par l'API, photo effacée du serveur après 24 heures. Attendu : le brouillon revient avec les photos déjà envoyées ; une photo en échec se renvoie ou se retire ; l'envoi de l'annonce attend la fin des envois de photos ; une photo disparue est signalée. Tests aux tâches 16 et 17.
5. **Adresse de résultats bricolée ou ancienne.** `max=abc`, `min` plus grand que `max`, dates à l'envers, type inconnu, quartier disparu, `page=0`. Attendu : la page s'affiche, les valeurs invalides sont ignorées sans erreur, et l'API ne reçoit que des valeurs valides. Tests aux tâches 7 et 9.

## Fichiers

```
src/main.ts, main.server.ts, server.ts, globals.d.ts, index.html, styles.css
src/locale/                     messages.json (extrait), messages.en.json (traduit)
src/app/                        app.ts|html|css, app.config.ts, app.config.server.ts, app.routes.ts, app.routes.server.ts,
                                config.ts
src/app/serveur/                ip.ts, plan-du-site.ts
src/app/api/                    modeles.ts, erreurs.ts, intercepteurs.ts, stockage.ts, referentiel.service.ts,
                                annonces.api.ts, recherche.api.ts, auth.api.ts, bailleur.api.ts, photos.api.ts,
                                confirmation.api.ts, equipe.api.ts
src/app/regles/                 prix.ts, dates.ts, calcul.ts, telephone.ts, whatsapp.ts, images.ts, filtres-url.ts,
                                etiquettes.ts, quartiers.ts, carte.ts, langue.ts, annonce-form.ts
src/app/commun/                 seo.service.ts, messages.service.ts, favoris.service.ts, hors-ligne.service.ts,
                                session.service.ts, gardes.ts, liens.ts, ecran.ts, voix.service.ts, installation.service.ts
src/app/ui/                     sprite, icone, en-tete, barre-mobile, pied, messages, photo, carte-annonce, rangee,
                                feuille, pagination, code-sms, hors-ligne, carte-installer ; prix.pipe.ts
src/app/pages/                  introuvable, accueil, recherche, carte-quartiers, fiche, contact, signalement, favoris,
                                quartier, simples, connexion, compte, publier, mes-annonces, confirmation, equipe
public/                         fonts/, icons/, favicon.ico, manifest.webmanifest
scripts/                        i18n-comparer.mjs (+ .test.mjs), i18n-verifier.mjs, icone.svg, icones.mjs, lighthouse.mjs
e2e/                            playwright.config.ts, global-setup.ts, outils.ts, *.spec.ts
ngsw-config.json, Dockerfile, .dockerignore, README.md
```

---

### Tâche 1 : Socle : branche, app Angular 22, deux langues, page introuvable

**Fichiers :**
- Supprimer : l'ancienne app (`src/`, `public/`, `angular.json`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `proxy.conf.json`, `nginx.conf`, `Dockerfile`, `.dockerignore`, `.editorconfig`, `.gitignore`, `.vscode/`, `README.md`)
- Créer : l'app générée ; `src/globals.d.ts` ; `src/locale/messages.json`, `src/locale/messages.en.json` ; `src/app/pages/introuvable/{introuvable.ts,introuvable.spec.ts}` ; `scripts/{i18n-comparer.mjs,i18n-comparer.test.mjs,i18n-verifier.mjs}` ; copies de la conception et des deux plans sous `docs/superpowers/`
- Modifier (après génération) : `angular.json`, `package.json`, `.gitignore`, `src/app/{app.ts,app.html,app.css,app.spec.ts,app.config.ts,app.routes.ts,app.routes.server.ts}`

**Interfaces :**
- Produit :
  - projet `bailleurnet`, sortie `dist/bailleurnet/` (`browser/`, `browser/en/`, `server/server.mjs`) ;
  - `angular.json` :
    - `i18n` : `{"sourceLocale": {"code": "fr", "subPath": ""}, "locales": {"en": {"translation": "src/locale/messages.en.json", "subPath": "en"}}}` ;
    - configurations `production` (`localize: true`, `i18nMissingTranslation: "error"`), `development` (`localize: ["fr"]`) et `development-en` (`localize: ["en"]`), avec ces `define` :

      | Clé | `development`, `development-en` | `production` |
      |---|---|---|
      | `BN_API_URL` | `"'http://127.0.0.1:8010/api/v1'"` | `"'https://api.bailleurnet.com/api/v1'"` |
      | `BN_SITE_URL` | `"'http://127.0.0.1:4200'"` | `"'https://bailleurnet.com'"` |
      | `BN_AIDE_WHATSAPP` | `"''"` | `"''"` |

    - `security.allowedHosts: ["localhost", "127.0.0.1", "bailleurnet.com", "www.bailleurnet.com"]` (le serveur de rendu répond 400 à tout autre hôte ; un autre nom, celui d'un serveur de test par exemple, s'ajoute par la variable `NG_ALLOWED_HOSTS`) ; budget `initial` : avertissement à 500 kB, erreur à 700 kB (taille brute ; le vrai contrôle, en gzip, est à la tâche 21) ;
  - `src/globals.d.ts` : `declare const BN_API_URL: string; declare const BN_SITE_URL: string; declare const BN_AIDE_WHATSAPP: string;` ;
  - scripts npm : `start` = `ng serve --host 127.0.0.1 --port 4200` ; `start:en` = le même avec `--configuration development-en` ; `build` = `ng build` ; `test` = `ng test --no-watch` ; `test:scripts` = `node --test scripts/*.test.mjs` ; `i18n` = `ng extract-i18n --format json --output-path src/locale && node scripts/i18n-verifier.mjs` ; `serve:ssr` = `node dist/bailleurnet/server/server.mjs` ;
  - `comparerTraductions(source: Record<string, string>, cible: Record<string, string>): {manquants: string[], perimes: string[]}` (`scripts/i18n-comparer.mjs`), listes triées ; `scripts/i18n-verifier.mjs` lit les `translations` de `src/locale/messages.json` et de `messages.en.json`, affiche les deux listes et sort en code 1 si l'une n'est pas vide ;
  - `app.config.ts` : `provideBrowserGlobalErrorListeners()`, `provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled'}))`, `provideClientHydration(withI18nSupport(), withEventReplay())` ;
  - `Introuvable` (`bn-introuvable`) : pose `RESPONSE_INIT.status = 404` quand le jeton existe (`inject(RESPONSE_INIT, {optional: true})`) ; route `**`, rendue côté serveur (`app.routes.server.ts` : `{path: '**', renderMode: RenderMode.Server}`) ;
  - `App` : seulement `<router-outlet />` ; la coquille arrive à la tâche 3.

Textes de la page introuvable : titre « Cette page n'existe pas », texte « Le lien est peut-être ancien, ou l'annonce n'est plus en ligne. », liens « Revenir à l'accueil » (`/`) et « Voir les annonces » (`/recherche`).

- [ ] **Étape 1 : créer la branche et retirer l'ancienne app**

```bash
git stash push -m "config locale up-app" -- proxy.conf.json src/environments/environment.development.ts
git switch -c refonte/projet-1 up-app
git rm -r -q src public angular.json package.json package-lock.json tsconfig.json tsconfig.app.json tsconfig.spec.json proxy.conf.json nginx.conf Dockerfile .dockerignore .editorconfig .gitignore .vscode README.md
rm -rf node_modules .angular src public
```
Expected: `git status --short` ne liste que des suppressions (`D `). La configuration locale de `up-app` reste dans `git stash list` ; revenir sur `up-app` demandera `npm ci`.

- [ ] **Étape 2 : générer l'app et l'installer**

```bash
D=$(mktemp -d)
npx -y @angular/cli@22.3.2 new bailleurnet --directory "$D/bailleurnet" --ssr --style=css --routing --skip-git --skip-install --ai-config=none --interactive=false --package-manager=npm
cp -a "$D/bailleurnet/." . && rm -rf "$D"
```
Puis, dans `package.json`, les versions exactes des Global Constraints pour `@angular/*`, et `npm install`, puis `npx ng add @angular/localize@22.3.4 --skip-confirmation`.
Expected: `npx ng version` affiche Angular 22.3.4 et Angular CLI 22.3.2 ; `src/main.ts`, `src/server.ts` et `src/app/app.ts` existent.

- [ ] **Étape 3 : écrire les tests qui échouent**

```js
// scripts/i18n-comparer.test.mjs (node:test, node:assert/strict)
test('signale les manquants et les périmés') : comparerTraductions({a: 'A', b: 'B'}, {b: 'B', c: 'C'}) → {manquants: ['a'], perimes: ['c']}
test('rien à signaler') : comparerTraductions({a: 'A'}, {a: 'X'}) → {manquants: [], perimes: []}
```
```ts
// src/app/pages/introuvable/introuvable.spec.ts
it('pose le statut 404 sur le serveur') : providers [{provide: RESPONSE_INIT, useValue: init = {}}] ; après création, init.status === 404
it('propose le retour à l\'accueil') : un lien « Revenir à l'accueil » vers '/'
// src/app/app.spec.ts (remplace les tests générés)
it('contient un router-outlet')
```

- [ ] **Étape 4 : les lancer**

Run: `npm run test:scripts && npm test`
Expected: FAIL (`i18n-comparer.mjs` et `Introuvable` absents).

- [ ] **Étape 5 : écrire la configuration, le comparateur, le vérificateur et la page introuvable**

Ajouter à `.gitignore` : `/test-results`, `/playwright-report`, `/e2e/.etat.json`.

- [ ] **Étape 6 : extraire les textes et les traduire**

Run: `npm run i18n` une première fois, puis écrire `src/locale/messages.en.json` (`{"locale": "en", "translations": {…}}`, mêmes identifiants), puis `npm run i18n` de nouveau.
Expected: la seconde fois, aucun identifiant manquant ni périmé, code de sortie 0.

- [ ] **Étape 7 : vérifier le build et le serveur**

Run:
```bash
npm test && npm run test:scripts && npm run build
PORT=4310 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4310/nimporte
curl -s http://127.0.0.1:4310/en/nimporte | grep -o 'lang="en"'
kill $P
```
Expected: tests verts ; `404` ; `lang="en"`.

- [ ] **Étape 8 : copier la conception et les plans, puis commit**

```bash
mkdir -p docs/superpowers/specs docs/superpowers/plans
cp ../docs/superpowers/specs/2026-12-25-bailleurnet-projet-1-design.md docs/superpowers/specs/
cp ../docs/superpowers/plans/2026-12-25-bailleurnet-projet-1-*.md docs/superpowers/plans/
git add -A && git commit -m "Nouvelle app Angular 22 : rendu serveur, français et anglais, page introuvable"
```

### Tâche 2 : Accès à l'API : configuration, modèles, erreurs, intercepteurs, services, serveur de rendu

**Fichiers :**
- Créer : `src/app/config.ts`, `src/app/serveur/ip.ts`, `src/app/api/{modeles,erreurs,intercepteurs,stockage,referentiel.service,annonces.api,recherche.api,auth.api,bailleur.api,photos.api,confirmation.api,equipe.api}.ts`, et un `.spec.ts` pour `config`, `ip`, `erreurs`, `intercepteurs`, `stockage`, `referentiel.service`, `annonces.api`, `photos.api`
- Modifier : `src/server.ts`, `src/app/app.config.ts`, `src/app/app.config.server.ts`, `package.json` (`compression` 1.8.2 et `@types/compression`)

**Interfaces :**
- `config.ts` :
  - jetons `API_BASE`, `SITE_URL`, `AIDE_WHATSAPP` (`InjectionToken<string>`, `providedIn: 'root'`), dont les fabriques lisent `BN_API_URL`, `BN_SITE_URL` et `BN_AIDE_WHATSAPP` avec la garde `typeof X !== 'undefined'`, sinon les valeurs de production ;
  - `apiInterne(env: Record<string, string | undefined>, publique: string): string` : `${API_URL_INTERNE sans « / » final}/api/v1` si `env.API_URL_INTERNE` est rempli, sinon `publique` ;
  - `carteOrigines(interne: string, publique: string): Record<string, string>` : `{[origine de interne]: origine de publique}`, ou `{}` si les deux origines sont égales.
- `serveur/ip.ts` : `ipVisiteur(ip: string | undefined): string | null` (retire le préfixe `::ffff:` ; `null` si vide).
- `api/modeles.ts`, types du contrat :
  - `Periode = 'mois' | 'nuit'` ; `TypeLogement = 'chambre' | 'studio' | 'appartement' | 'maison'` ; `Publieur = 'proprietaire' | 'agent'` ; `StatutAnnonce` (les sept valeurs) ; `RaisonMasquage = 'disponibilite' | 'equipe'` ; `Motif = 'frais_de_visite' | 'deja_loue' | 'prix_faux' | 'photos_fausses' | 'arnaque' | 'autre'` ; `Role = 'super_admin' | 'admin' | 'annonceur'` ;
  - `TaillePhoto {w, url}` ; `PhotoCarte {color, width, height, sizes: TaillePhoto[]}` ; `Photo extends PhotoCarte {token, status: 'en_cours' | 'prete' | 'echec'}` ; `QuartierCourt {slug, name}` ;
  - `Carte` (avec `commission`), `Fiche`, `Equipement`, `StatsOnglet {count, median: number | null}`, `Quartier`, `Page<T> {data: T[]; meta: {current_page, last_page, per_page, total}}`, `PageRecherche` (meta en plus : `tabs {mois, nuit}`, `neighbors {quartiers, data} | null`, `without_filter: Partial<Record<'type' | 'meuble' | 'quartier' | 'min' | 'max' | 'equipements', number>> | null`), `FiltresCompris`, `Comprehension {filters, source, tabs}`, `User` (avec `status?` et `listings_count?`), `ChampsAnnonce` (les champs de la tâche 9 du back, `quartier` en slug, `photos` en jetons), `AnnonceBailleur` (`photos: Photo[]`, `quartier` en slug), `AnnonceEquipe`, `SignalementEquipe`, `Tableau`, `MotifRefus {code, label_fr, label_en}`, `LienConfirmation`, `PlanDuSite`.
- `api/erreurs.ts` :
  - `class ErreurApi extends Error` : `statut: number`, `code: string | null`, `champs: Record<string, string[]>`, `retryAfter: number | null`, `donnees: Record<string, unknown>` ;
  - `erreurDepuis(e: unknown): ErreurApi` : statut 0 → code `reseau` ; `TimeoutError` de rxjs → statut 0, code `delai` ; corps `{code, message, …}` → `code`, `message`, `donnees` ; corps de validation `{message, errors}` → `champs` ; `retry_after` → `retryAfter` ;
  - `estIntrouvable(e: ErreurApi): boolean` (404) ; `estIndisponible(e: ErreurApi): boolean` (statut 0 ou ≥ 500).
- `api/intercepteurs.ts`, enregistrés dans cet ordre par `provideHttpClient(withInterceptors([erreursInterceptor, serveurInterceptor, credentialsInterceptor]))` :
  - `erreursInterceptor` : toute erreur devient une `ErreurApi` ;
  - `serveurInterceptor` : sur le serveur seulement (`isPlatformServer`), ajoute `X-Forwarded-For` depuis `REQUEST_CONTEXT` (`{ip}`) s'il est rempli, et `timeout(4000)` ;
  - `credentialsInterceptor` : `withCredentials: true` seulement pour une URL qui commence par `API_BASE`, et seulement pour une requête autre que GET, ou un GET dont le chemin, après `API_BASE`, commence par `/moi`, `/bailleur/`, `/equipe/` ou `/auth/`.
- `api/stockage.ts` : `Stockage` (root) : `lire<T>(cle: string, defaut: T): T`, `ecrire(cle: string, valeur: unknown): boolean` (faux si le quota est plein ou le stockage absent), `retirer(cle: string): void`, et les mêmes sur la session (`lireSession`, `ecrireSession`). Sur le serveur, rien n'est lu ni écrit.
- `api/referentiel.service.ts` : `ReferentielService` (root), chargé une fois par instance de l'app :
  - `quartiers: Signal<Quartier[]>` (`httpResource` sur `/villes/yaounde/quartiers`, lancé à la création) ; `quartiersCarte: Signal<Quartier[]>` (`map` non nul et `parent` nul, triés par `localeCompare` en français) ; `quartier(slug: string): Quartier | undefined` ; `nomQuartier(slug: string): string | null` ;
  - `equipements: Signal<Equipement[]>` (`httpResource` sur `/equipements`, lancé au premier appel de `chargerEquipements(): void`) ; `libelleEquipement(code: string): string | null`, selon `LOCALE_ID` ;
  - `erreur: Signal<boolean>`.
- Services d'API (root, `HttpClient`, URL `${API_BASE}/…`) :
  - `AnnoncesApi` : `rechercher(f: Filtres, page: number, parPage = 20): Observable<PageRecherche>` (n'envoie que les filtres remplis ; `quartier` et `equipements` joints par des virgules ; `meuble` en `1` ou `0` ; `page`, puis `par_page`), `lot(refs: string[]): Observable<Carte[]>` (aucun appel si la liste est vide ; 50 au plus), `fiche(ref: string, dates?: {arrivee: string; depart: string}): Observable<Fiche>`, `similaires(ref: string, periode: Periode): Observable<Carte[]>`, `vue(ref: string): Observable<void>`, `contact(ref: string, channel: 'whatsapp' | 'appel'): Observable<{channel: string; phone: string}>`, `signaler(ref: string, corps: {reason: Motif; comment?: string; phone?: string}): Observable<void>` ;
  - `Filtres`, déclaré dans `modeles.ts` et lu depuis l'adresse à la tâche 7 : `{periode: Periode; type: TypeLogement | null; meuble: boolean | null; quartier: string[]; min: number | null; max: number | null; equipements: string[]; arrivee: string | null; depart: string | null}` ;
  - `RechercheApi.comprendre(phrase: string): Observable<Comprehension>` (corps `{phrase, ville: 'yaounde'}`) ;
  - `AuthApi` : `demanderCode(phone: string, locale: string)`, `verifier(corps: {phone; code; first_name?; last_name?; locale?}): Observable<{user: User; created: boolean}>`, `deconnexion()`, `moi(): Observable<User>`, `modifierMoi(corps)` ;
  - `BailleurApi` : `liste(): Observable<AnnonceBailleur[]>`, `lire(ref)`, `creer(champs: ChampsAnnonce & {consent: true})`, `modifier(ref, champs: Partial<ChampsAnnonce>)`, `action(ref, a: 'libre' | 'louee' | 'retirer' | 'renvoyer')` ;
  - `PhotosApi` : `envoyer(blob: Blob, nom: string): Observable<EnvoiPhoto>` avec `EnvoiPhoto = {etat: 'progression'; pourcentage: number} | {etat: 'fin'; photo: Photo}`, par `XMLHttpRequest` (le backend fetch d'Angular ne donne pas la progression d'un envoi) créé par le jeton `FABRIQUE_XHR: InjectionToken<() => XMLHttpRequest>` ; erreurs passées par `erreurDepuis` ; un désabonnement appelle `abort()` ; `lire(token: string): Observable<Photo>` ;
  - `ConfirmationApi` : `lire(token)`, `repondre(token, reponse: 'libre' | 'louee')` ;
  - `EquipeApi` : `tableau()`, `relecture(page)`, `motifs()`, `annonce(ref)`, `decider(ref, action: 'accepter' | 'refuser' | 'masquer' | 'retirer' | 'remettre', corps?: {reason?: string; text?: string})`, `signalements(page)`, `classer(ref, text?)`, `utilisateurs(telephone: string | null, page)`, `bloquer(id)`, `debloquer(id)`, `membres()`, `ajouterMembre(corps)`, `retirerMembre(id)`.
- `server.ts` : `compression()` avant tout ; `app.set('trust proxy', process.env['PROXIES_DE_CONFIANCE'] ?? 'loopback, linklocal, uniquelocal')` ; `angularApp.handle(req, {ip: ipVisiteur(req.ip)})` ; port `PORT`, sinon 4000.
- `app.config.server.ts` : `API_BASE` fourni par `useFactory: () => apiInterne(process.env, BN_API_URL)` ; `HTTP_TRANSFER_CACHE_ORIGIN_MAP` (de `@angular/common/http`) fourni par `useFactory: () => carteOrigines(apiInterne(process.env, BN_API_URL), BN_API_URL)`. Les chemins `/api/v1` sont les mêmes des deux côtés, ce qui permet au navigateur de réutiliser les réponses du serveur.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// config.spec.ts
apiInterne({API_URL_INTERNE: 'http://web'}, 'https://api.bailleurnet.com/api/v1') → 'http://web/api/v1'
apiInterne({API_URL_INTERNE: 'http://web/'}, …) → 'http://web/api/v1'
apiInterne({}, 'https://api.bailleurnet.com/api/v1') → 'https://api.bailleurnet.com/api/v1'
carteOrigines('http://web/api/v1', 'https://api.bailleurnet.com/api/v1') → {'http://web': 'https://api.bailleurnet.com'}
carteOrigines('http://127.0.0.1:8010/api/v1', 'http://127.0.0.1:8010/api/v1') → {}
// ip.spec.ts
ipVisiteur('::ffff:41.202.1.1') → '41.202.1.1' ; ipVisiteur('41.202.1.1') → '41.202.1.1' ; ipVisiteur(undefined) → null ; ipVisiteur('') → null
// erreurs.spec.ts
422 {code: 'code_invalide', message: 'Code faux', attempts_left: 4} → statut 422, code 'code_invalide', donnees.attempts_left 4
422 {message: '…', errors: {phone: ['Numéro invalide']}} → code null, champs.phone[0] 'Numéro invalide'
429 {code: 'trop_de_demandes', message: '…', retry_after: 30} → retryAfter 30
new HttpErrorResponse({status: 0}) → code 'reseau', estIndisponible true
new TimeoutError() → statut 0, code 'delai', estIndisponible true
404 {code: 'introuvable'} → estIntrouvable true, estIndisponible false
// intercepteurs.spec.ts (HttpTestingController ; API_BASE = 'http://api.test/api/v1')
it('GET public sans cookie') : GET http://api.test/api/v1/annonces → withCredentials false
it('GET privés avec cookie') : …/moi, …/bailleur/annonces, …/equipe/tableau → withCredentials true
it('POST avec cookie') : POST …/annonces/BN-1234/contact → withCredentials true
it('jamais vers un autre site') : POST https://ailleurs.test/x → withCredentials false
it('serveur : X-Forwarded-For et 4 secondes au plus') : PLATFORM_ID 'server', REQUEST_CONTEXT {ip: '41.202.1.1'}
    → en-tête X-Forwarded-For '41.202.1.1' ; sans réponse après vi.advanceTimersByTime(4000) → ErreurApi code 'delai'   // Review Focus 1
it('navigateur : ni en-tête ni délai') : PLATFORM_ID 'browser' → pas de X-Forwarded-For
it('les erreurs deviennent des ErreurApi') : réponse 409 {code: 'masquee_par_equipe'} → instanceof ErreurApi, code 'masquee_par_equipe'
// stockage.spec.ts
it('valeur par défaut si la clé manque ou si le JSON est abîmé')
it('ecrire renvoie false quand le quota est plein') : setItem lève DOMException('', 'QuotaExceededError') → false, sans exception
// referentiel.service.spec.ts
it('quartiersCarte : quartiers de la carte seulement, triés') : Tsinga, Obili (parent melen, map null), Bastos, Etoa-Meki → ['bastos', 'etoa-meki', 'tsinga']
it('libellé d\'équipement selon la langue') : LOCALE_ID 'en', {code: 'forage', label_fr: 'Forage', label_en: 'Borehole water'} → 'Borehole water'
// annonces.api.spec.ts
it('n\'envoie que les filtres remplis') : {periode: 'mois', type: 'chambre', meuble: true, quartier: ['melen', 'obili'], min: null, max: 40000,
    equipements: ['forage'], arrivee: null, depart: null}, page 2
    → GET …/annonces?periode=mois&type=chambre&meuble=1&quartier=melen,obili&max=40000&equipements=forage&page=2&par_page=20
it('lot vide : aucun appel')
// photos.api.spec.ts (FABRIQUE_XHR fournit un faux XMLHttpRequest)
it('émet la progression puis la photo') : upload.onprogress {loaded: 50, total: 100} → {etat: 'progression', pourcentage: 50} ;
    load, statut 201, corps Photo → {etat: 'fin', photo}
it('422 → ErreurApi avec les champs')
it('désabonnement → abort()')
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL (fichiers absents).

- [ ] **Étape 3 : écrire la configuration, les modèles, les erreurs, les intercepteurs, le stockage, le référentiel et les services**

- [ ] **Étape 4 : brancher le serveur de rendu**

`npm i -E compression@1.8.2 && npm i -D -E @types/compression`, puis `server.ts` et `app.config.server.ts` comme ci-dessus.

- [ ] **Étape 5 : vérifier**

Run:
```bash
npm test && npm run build
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s -o /dev/null -D - --compressed http://127.0.0.1:4310/ | grep -i '^content-encoding'
kill $P
```
Expected: tests verts ; `content-encoding: gzip`.

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Accès à l'API : configuration, intercepteurs, erreurs, services et serveur de rendu"
```

### Tâche 3 : Identité et coquille : styles, polices, icônes, en-tête, barre du bas, pied de page, messages

**Fichiers :**
- Créer : `public/fonts/{gabarito-latin-wght-normal.woff2,figtree-latin-wght-normal.woff2,OFL-gabarito.txt,OFL-figtree.txt}` ; `src/app/ui/sprite/sprite.ts` ; `src/app/ui/icone/{icone.ts,icones.ts,icone.spec.ts}` ; `src/app/ui/en-tete/en-tete.ts` ; `src/app/ui/barre-mobile/barre-mobile.ts` ; `src/app/ui/pied/{pied.ts,pied.spec.ts}` ; `src/app/ui/messages/messages.ts` ; `src/app/commun/{messages.service.ts,messages.service.spec.ts}` ; `src/app/regles/{langue.ts,langue.spec.ts}`
- Modifier : `src/styles.css`, `src/index.html`, `src/app/{app.ts,app.html,app.css,app.spec.ts}`, `package.json`, `src/locale/*`

**Interfaces :**
- Consomme : `ReferentielService.quartiersCarte`, `AIDE_WHATSAPP` (tâche 2).
- Produit :
  - `styles.css` : les variables `--green: #177245; --green-deep: #0F4D2F; --green-soft: #E3F1E8; --ink: #142A1E; --slate: #5B6B61; --line: #DCE5DE; --bg: #F4F7F4; --taxi: #F4C20D; --red: #A63D2A; --red-soft: #F7E4DF; --f-display: "Gabarito", system-ui, sans-serif; --f-ui: "Figtree", system-ui, sans-serif; --r-carte: 14px; --r-pilule: 999px; --ombre: 0 18px 40px -26px rgba(20, 42, 30, .5)` ; deux `@font-face` (Gabarito `font-weight: 600 800`, Figtree `font-weight: 400 700`, `font-display: swap`, `src: url(/fonts/….woff2) format("woff2")`, `unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD`) ; `:focus-visible {outline: 3px solid var(--green); outline-offset: 2px}` ; sous `prefers-reduced-motion: reduce`, animations et transitions ramenées à 0,01 ms et `scroll-behavior: auto` ; classe `.visuellement-cache` ;
  - `index.html` : `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<meta name="theme-color" content="#177245">`, et un `<link rel="preload" as="font" type="font/woff2" crossorigin>` pour chacune des deux polices (`/fonts/…`, chemin absolu partagé par les deux langues) ;
  - `bn-sprite` : `<svg width="0" height="0" style="position:absolute" aria-hidden="true">` qui contient les `<symbol>` des maquettes, copiés tels quels : `i-search`, `i-mic`, `i-heart`, `i-check`, `i-compass`, `i-plus`, `i-minus`, `i-user`, `i-sliders`, `i-key`, `i-map`, `i-back`, `i-pen`, `i-flag`, `i-camera`, `i-share`, `i-phone`, `i-chat`, `i-eye`, `i-wifi`, `i-snow`, `i-bolt`, `i-drop`, `i-shield`, `i-car`, `i-tv`, `i-pot`, `i-gauge`, `i-shower`, `i-closet`, `i-road` ; plus deux symboles nouveaux, `i-close` (`<path d="M6 6l12 12M18 6L6 18"/>`) et `i-list` (`<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>`), en `viewBox="0 0 24 24"` ;
  - `bn-icone` : entrée requise `nom` ; rend `<svg class="i" aria-hidden="true" focusable="false"><use [attr.href]="'#' + nom()"/></svg>`, avec le style `.i` des maquettes ;
  - `icones.ts` : `iconeEquipement(code: string): string` : `compteur_individuel` → `i-gauge`, `douche_interne` → `i-shower`, `forage` → `i-drop`, `gardien` → `i-shield`, `placard` → `i-closet`, `route_bitumee` → `i-road`, `wifi` → `i-wifi`, `climatisation` → `i-snow`, `groupe_electrogene` → `i-bolt`, `parking` → `i-car`, `television` → `i-tv`, `cuisine_equipee` → `i-pot`, tout autre code → `i-check` ;
  - `urlAutreLangue(chemin: string, locale: string): string` (`regles/langue.ts`) : depuis le français, `/en` devant le chemin du routeur ; depuis l'anglais, le chemin seul ;
  - `bn-en-tete`, à partir de 900 px : la marque « BailleurNet » des maquettes (vers `/`) ; liens « Meublés » (`/recherche?periode=nuit`), « Logements » (`/recherche?periode=mois`), « Favoris » (`/favoris`) ; bouton « Publier une annonce » (`/publier`) ; « Se connecter » (`/connexion`, remplacé à la tâche 15) ; lien de langue « EN » ou « FR », un `<a [href]>` vers `urlAutreLangue(router.url, LOCALE_ID)` (l'autre langue est une autre app : pas de `routerLink`) ;
  - `bn-barre-mobile`, sous 900 px, fixée en bas : Explorer (`/`, `i-compass`), Favoris (`/favoris`, `i-heart`), Publier (`/publier`, `i-plus`, style `.plus` des maquettes), Profil (`/compte`, `i-user`) ; lien actif par `routerLinkActive` et `aria-current="page"` ;
  - `bn-pied` : colonne « Quartiers » (les quartiers de `quartiersCarte()`, vers `/yaounde/{slug}`) ; colonne « BailleurNet » : « À propos » (`/comment-ca-marche`), « Aide sur WhatsApp » (`https://wa.me/` suivi de `AIDE_WHATSAPP` sans « + », absent si le réglage est vide), « Comment signaler une annonce » (`/comment-ca-marche#signaler`), « Conditions d'utilisation » (`/conditions`), « Confidentialité » (`/confidentialite`) ; colonne « Langue » : « Français », « English » ; dernière ligne « BailleurNet, Yaoundé » et « Publier une annonce » ;
  - `MessagesService` (root) : `messages: Signal<{id: number; texte: string; type: 'info' | 'erreur'}[]>`, `afficher(texte: string, type: 'info' | 'erreur' = 'info', duree = 4000): void` ; `bn-messages` : zone `role="status" aria-live="polite"`, au-dessus de la barre du bas ;
  - `App` : lien d'évitement « Aller au contenu » (`href="#contenu"`, visible au focus), `bn-sprite`, `bn-en-tete`, `<main id="contenu" tabindex="-1">` autour du `router-outlet`, `bn-pied`, `bn-barre-mobile`, `bn-messages`.

- [ ] **Étape 1 : copier les polices**

```bash
npm i -D -E @fontsource-variable/gabarito@5.3.1 @fontsource-variable/figtree@5.3.1
mkdir -p public/fonts
cp node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2 node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2 public/fonts/
cp node_modules/@fontsource-variable/gabarito/LICENSE public/fonts/OFL-gabarito.txt
cp node_modules/@fontsource-variable/figtree/LICENSE public/fonts/OFL-figtree.txt
```
Expected: `ls public/fonts` liste les quatre fichiers.

- [ ] **Étape 2 : écrire les tests qui échouent**

```ts
// icone.spec.ts
it('pointe vers le symbole') : nom 'i-heart' → <use href="#i-heart">, svg aria-hidden 'true'
it('icône d\'un équipement') : iconeEquipement('forage') → 'i-drop' ; iconeEquipement('inconnu') → 'i-check'
// langue.spec.ts
urlAutreLangue('/annonce/BN-1234?x=1', 'fr') → '/en/annonce/BN-1234?x=1' ; urlAutreLangue('/', 'fr') → '/en/'
urlAutreLangue('/recherche?periode=nuit', 'en') → '/recherche?periode=nuit' ; urlAutreLangue('/', 'en') → '/'
// pied.spec.ts (ReferentielService simulé)
it('les quartiers de la carte, dans l\'ordre') : quartiersCarte [Bastos, Tsinga] → liens '/yaounde/bastos' puis '/yaounde/tsinga'
it('aide sur WhatsApp selon le réglage') : AIDE_WHATSAPP '' → pas de lien « Aide sur WhatsApp » ;
    '+237699000000' → href 'https://wa.me/237699000000'
// messages.service.spec.ts (vi.useFakeTimers)
it('un message disparaît après sa durée') : afficher('Lien copié') → 1 message ; vi.advanceTimersByTime(4000) → 0
// app.spec.ts
it('lien d\'évitement et zone principale') : a[href="#contenu"] et main#contenu présents
```

- [ ] **Étape 3 : les lancer**

Run: `npm test`
Expected: FAIL (composants absents).

- [ ] **Étape 4 : écrire les styles, le sprite, les icônes, l'en-tête, la barre du bas, le pied de page et les messages**

Reprendre le balisage et le CSS des maquettes (`accueil-complet.html` pour l'en-tête, la barre du bas et le pied de page), avec les variables ci-dessus à la place des valeurs en dur.

- [ ] **Étape 5 : traduire**

Run: `npm run i18n`, compléter `messages.en.json`, puis `npm run i18n`.
Expected: aucun identifiant manquant ni périmé.

- [ ] **Étape 6 : vérifier**

Run: `npm test`, puis `npm start` (API lancée sur 8010) ; ouvrir `http://127.0.0.1:4200` à 375 px puis à 1280 px de large.
Expected: tests verts ; à 1280 px l'en-tête, à 375 px la barre du bas ; le pied de page liste les 13 quartiers de la carte ; l'onglet Réseau montre les deux polices servies depuis `/fonts/` ; couleurs et marque conformes à `accueil-complet.html`.

- [ ] **Étape 7 : commit**

```bash
git add -A && git commit -m "Identité : couleurs, polices, icônes, en-tête, barre du bas et pied de page"
```

### Tâche 4 : Référencement : balises de page, plan du site, robots.txt

**Fichiers :**
- Créer : `src/app/commun/{seo.service.ts,seo.service.spec.ts}`, `src/app/serveur/{plan-du-site.ts,plan-du-site.spec.ts}`
- Modifier : `src/server.ts`, `src/app/pages/introuvable/introuvable.ts`

**Interfaces :**
- Consomme : `SITE_URL`, `apiInterne` (tâche 2) ; `PlanDuSite` (`modeles.ts`).
- Produit :
  - `Seo.definir(p: {titre: string; description?: string; chemin: string; image?: string | null; indexer?: boolean; type?: 'website' | 'article'}): void` :
    - `<title>` = `${titre} | BailleurNet` ; `meta[name=description]` ;
    - `link[rel=canonical]` = `SITE_URL`, plus `/en` en anglais, plus `chemin` ;
    - `link[rel=alternate]` pour `hreflang="fr"` (sans préfixe), `"en"` (préfixe `/en`) et `"x-default"` (comme `fr`) ;
    - `meta[name=robots]` = `noindex,follow` si `indexer === false`, retirée sinon ;
    - `og:title`, `og:description`, `og:url` (la canonical), `og:type` (`website` par défaut), `og:site_name` « BailleurNet », `og:locale` (`fr_FR` ou `en_GB`), `og:image` si `image` ; `twitter:card` = `summary_large_image` avec une image, `summary` sans ;
    - chaque balise est remplacée, jamais doublée, quand on passe d'une page à l'autre dans le navigateur ;
  - `planDuSiteXml(donnees: PlanDuSite, siteUrl: string): string` : `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` ; chemins `/`, `/comment-ca-marche`, `/{ville}/{slug}` pour chaque quartier, `/annonce/{reference}/{slug}` pour chaque annonce avec `<lastmod>` = date de `updated_at` dans le fuseau de Yaoundé (`AAAA-MM-JJ`) ; chaque chemin donne deux `<url>` (français et anglais), qui portent chacune les deux `<xhtml:link rel="alternate" hreflang="fr|en">` ; textes échappés (`&`, `<`, `>`, `"`, `'`) ;
  - `robotsTxt(siteUrl: string): string` : `User-agent: *`, puis `Disallow:` pour `/publier`, `/compte`, `/connexion`, `/equipe`, `/c/` et leurs équivalents sous `/en/`, puis `Sitemap: {siteUrl}/sitemap.xml` ;
  - `server.ts` : `GET /sitemap.xml` appelle `apiInterne(process.env, BN_API_URL) + '/plan-du-site'` avec `fetch` et `AbortSignal.timeout(4000)`, répond `application/xml; charset=utf-8` et `Cache-Control: public, max-age=3600`, ou 503 si l'API ne répond pas ; `GET /robots.txt` répond `text/plain; charset=utf-8` avec `robotsTxt(BN_SITE_URL)`. Ces deux routes passent avant le rendu d'Angular.
- `Introuvable` appelle `Seo.definir({titre: 'Page introuvable', chemin: router.url, indexer: false})`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// seo.service.spec.ts (SITE_URL 'https://bailleurnet.com', LOCALE_ID 'fr')
it('titre, description et canonical') : definir({titre: 'Studio meublé lumineux', description: 'Bastos, 15 000 FCFA la nuit',
    chemin: '/annonce/BN-2317/studio-meuble-lumineux'}) → document.title 'Studio meublé lumineux | BailleurNet' ;
    canonical 'https://bailleurnet.com/annonce/BN-2317/studio-meuble-lumineux'
it('alternates fr, en et x-default') : en → 'https://bailleurnet.com/en/annonce/BN-2317/studio-meuble-lumineux' ; x-default = fr
it('en anglais, la canonical porte /en') : LOCALE_ID 'en' → canonical 'https://bailleurnet.com/en/annonce/BN-2317/studio-meuble-lumineux'
it('noindex puis retour à la normale') : definir({…, indexer: false}) → meta robots 'noindex,follow' ; definir({…}) → plus de meta robots
it('aperçu de partage') : image 'https://api.bailleurnet.com/storage/p/1600.webp' → og:image, twitter:card 'summary_large_image'
it('pas de doublon') : deux appels → une seule canonical, une seule og:title
// plan-du-site.spec.ts
it('deux langues et leurs alternates') : quartiers [{ville: 'yaounde', slug: 'melen'}], annonces [{reference: 'BN-4821',
    slug: 'chambre-moderne', ville: 'yaounde', quartier: 'melen', updated_at: '2027-01-08T10:00:00+01:00'}]
    → contient '<loc>https://bailleurnet.com/yaounde/melen</loc>' et '<loc>https://bailleurnet.com/en/yaounde/melen</loc>',
      '<loc>https://bailleurnet.com/annonce/BN-4821/chambre-moderne</loc>' puis '<lastmod>2027-01-08</lastmod>',
      '<xhtml:link rel="alternate" hreflang="en" href="https://bailleurnet.com/en/annonce/BN-4821/chambre-moderne"/>'
it('date de Yaoundé') : updated_at '2027-01-07T23:30:00Z' → '<lastmod>2027-01-08</lastmod>'
it('échappe le XML') : slug 'a&b' → 'a&amp;b'
it('robots') : robotsTxt('https://bailleurnet.com') contient 'Disallow: /publier', 'Disallow: /en/equipe' et 'Sitemap: https://bailleurnet.com/sitemap.xml'
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire `Seo`, le plan du site, robots.txt et les deux routes du serveur**

- [ ] **Étape 4 : vérifier**

Run:
```bash
npm test && npm run build
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s http://127.0.0.1:4310/sitemap.xml | head -c 600; echo
curl -s http://127.0.0.1:4310/robots.txt
kill $P
```
Expected: tests verts ; un `<urlset>` avec les quartiers et les annonces de démonstration (`/annonce/BN-…`), en français et en anglais ; le robots.txt attendu.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Référencement : balises de page, plan du site et robots.txt"
```

### Tâche 5 : Formats et règles : prix, dates, calculs, téléphone, WhatsApp

**Fichiers :**
- Créer : `src/app/regles/{prix,dates,calcul,telephone,whatsapp}.ts` et leurs `.spec.ts`, `src/app/ui/{prix.pipe.ts,prix.pipe.spec.ts}`

**Interfaces :**
- Produit :
  - `prix(valeur: number, locale: string): string` = `formatNumber(valeur, locale, '1.0-0') + '\u00a0FCFA'` ; `nombre(valeur: number, locale: string): string` (sans « FCFA ») ; `PrixPipe` (`bnPrix`, autonome, pur), qui appelle `prix` avec `LOCALE_ID` ;
  - `dates.ts`, toujours dans le fuseau `+0100` :
    - `ilYA(iso: string, maintenant: Date, locale: string): string` : écart en jours du calendrier de Yaoundé ; sous 7 jours en jours, sous 30 en semaines (`floor(j / 7)`), sous 365 en mois (`floor(j / 30)`), sinon en années ; texte par `Intl.RelativeTimeFormat(locale, {numeric: 'auto'})` ;
    - `dateCourte(jour: string, locale: string): string` : `formatDate(jour, 'EEE d MMM', locale, '+0100')`, première lettre en majuscule ;
    - `plageDates(arrivee: string, depart: string, locale: string): string` : en français « Du 8 au 11 janv. », ou « Du 30 janv. au 2 févr. » sur deux mois ; en anglais « 8–11 Jan » ou « 30 Jan – 2 Feb » ;
    - `datesLongues(arrivee: string, depart: string, locale: string): string` : « du 8 au 11 janvier », ou « du 30 janvier au 2 février » (en anglais « from 8 to 11 January ») ;
    - `anciennete(depuis: string, maintenant: Date): {unite: 'mois' | 'ans'; n: number}` : mois entiers ; à partir de 12 mois, années entières ;
  - `calcul.ts` :
    - `calculerEntree(prixMois: number, avanceMois: number, cautionMois: number, commission: number | null): {avance: number; caution: number; commission: number; total: number}` ;
    - `coutNuits(nuits: number, prixNuit: number, prixSemaine: number | null): number` = `floor(n / 7) × semaine + min((n mod 7) × nuit, semaine)`, ou `n × nuit` sans prix à la semaine (même règle que `CalculPrix::coutNuits` du back) ;
    - `nuitsEntre(arrivee: string, depart: string): number` ;
    - `calculerSejour(prixNuit: number, prixSemaine: number | null, caution: number | null, arrivee: string, depart: string): {nuits: number; coutNuits: number; caution: number; total: number} | null` : `null` si le départ n'est pas après l'arrivée ou au-delà de 90 nuits ;
  - `telephone.ts` :
    - `normaliserTelephone(saisie: string): string | null` : même résultat que `Telephone::normaliser` du back ; on garde les chiffres ; un préfixe `00237`, `+237` ou `237` est retiré s'il reste alors 9 chiffres ; 9 chiffres donnent `+237…` ; tout le reste donne `null` ;
    - `estMobile(e164: string): boolean` (9 chiffres commençant par 6) ;
    - `validerTelephone(saisie: string, mobile: boolean): string | null` : `null` pour une saisie vide ou valable ; sinon « Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56. », ou, si `mobile` et que le numéro est un fixe, « Il faut un numéro de mobile (il commence par 6). » ;
    - `masquerTelephone(e164: string): string` ; `telephoneLisible(e164: string): string` ;
  - `whatsapp.ts` :
    - `titreCourt(titre: string): string` : jusqu'à la première virgule ; au-delà de 40 caractères, coupé à la dernière espace avant le 41e caractère, suivi de « … » ;
    - `questionsContact(periode: Periode): string[]` : « L'eau et l'électricité sont-elles comprises ? », « Le prix se discute-t-il ? », puis « Puis-je visiter cette semaine ? » au mois ou « Peut-on arriver le soir ? » à la nuit ;
    - `messageWhatsapp(m: {prenom: string; titre: string; quartier: string; reference: string; periode: Periode; arrivee: string | null; depart: string | null; questions: string[]}, locale: string): string`, écrit avec `$localize` (le texte suit la langue du build ; `locale` sert aux dates) ; les questions s'ajoutent à la fin, séparées par une espace :
      - au mois : « Bonjour {prénom}, je vous contacte depuis BailleurNet pour « {titre court} » à {quartier} (réf. {référence}). Le logement est-il toujours libre ? Quand puis-je le visiter ? » ;
      - à la nuit avec des dates : « Bonjour {prénom}, votre logement « {titre court} » à {quartier} (réf. {référence}) est-il libre {datesLongues} ? Je l'ai vu sur BailleurNet. » ;
      - à la nuit sans dates : « Bonjour {prénom}, je vous contacte depuis BailleurNet pour « {titre court} » à {quartier} (réf. {référence}). Quelles sont vos disponibilités ? » ;
      - en français, espace insécable U+00A0 à l'intérieur des guillemets et devant « ? » ; en anglais, guillemets “ ” : « Hello {first name}, I found “{title}” in {quartier} (ref. {reference}) on BailleurNet. Is it still available? When can I visit? », « Hello {first name}, is your place “{title}” in {quartier} (ref. {reference}) available {datesLongues}? I saw it on BailleurNet. », « Hello {first name}, I found “{title}” in {quartier} (ref. {reference}) on BailleurNet. When is it available? » ;
    - `lienWhatsapp(e164: string, message: string): string` = `https://wa.me/` + le numéro sans « + » + `?text=` + `encodeURIComponent(message)`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// prix.spec.ts
prix(25000, 'fr') → '25\u202f000\u00a0FCFA' ; prix(25000, 'en') → '25,000\u00a0FCFA' ; prix(0, 'fr') → '0\u00a0FCFA' ; nombre(30000, 'fr') → '30\u202f000'
// prix.pipe.spec.ts : LOCALE_ID 'fr', 100000 → '100\u202f000\u00a0FCFA'
// dates.spec.ts (maintenant = new Date('2027-01-08T09:00:00+01:00') sauf mention)
ilYA('2027-01-05T10:00:00+01:00', maintenant, 'fr') → 'il y a 3 jours'
ilYA('2027-01-08T08:00:00+01:00', maintenant, 'fr') → 'aujourd\u2019hui'
ilYA('2027-01-07T23:30:00+01:00', new Date('2027-01-08T00:30:00+01:00'), 'fr') → 'hier'
ilYA('2027-01-05T10:00:00+01:00', maintenant, 'en') → '3 days ago'
ilYA('2026-12-29T10:00:00+01:00', maintenant, 'fr') → 'la semaine dernière' ; ilYA('2026-11-24T10:00:00+01:00', maintenant, 'fr') → 'le mois dernier'
dateCourte('2027-01-08', 'fr') → 'Ven. 8 janv.' ; dateCourte('2027-01-08', 'en') → 'Fri 8 Jan'
plageDates('2027-01-08', '2027-01-11', 'fr') → 'Du 8 au 11 janv.' ; plageDates('2027-01-30', '2027-02-02', 'fr') → 'Du 30 janv. au 2 févr.'
plageDates('2027-01-08', '2027-01-11', 'en') → '8–11 Jan'
datesLongues('2027-01-08', '2027-01-11', 'fr') → 'du 8 au 11 janvier' ; datesLongues('2027-01-30', '2027-02-02', 'fr') → 'du 30 janvier au 2 février'
anciennete('2026-03-10', maintenant) → {unite: 'mois', n: 9} ; anciennete('2024-12-01', maintenant) → {unite: 'ans', n: 2} ;
anciennete('2027-01-01', maintenant) → {unite: 'mois', n: 0}
// calcul.spec.ts (valeurs des tests du back)
calculerEntree(25000, 2, 1, 25000) → {avance: 50000, caution: 25000, commission: 25000, total: 100000}
calculerEntree(40000, 3, 1, null).total → 160000
coutNuits(3, 15000, null) → 45000 ; coutNuits(8, 15000, 90000) → 105000 ; coutNuits(14, 15000, 90000) → 180000 ; coutNuits(6, 15000, 80000) → 80000
nuitsEntre('2027-01-08', '2027-01-11') → 3
calculerSejour(15000, null, 10000, '2027-01-08', '2027-01-11') → {nuits: 3, coutNuits: 45000, caution: 10000, total: 55000}
calculerSejour(15000, null, null, '2027-01-11', '2027-01-08') → null ; calculerSejour(15000, null, null, '2027-01-01', '2027-04-02') → null
// telephone.spec.ts (cas du TelephoneTest du back)                                                         // Review Focus 2
'6 99 12 34 56', '+237 699-12-34-56', '00237699123456', '237699123456' → '+237699123456' ; '222 23 45 67' → '+237222234567'
'69912345', '+33612345678', 'abc' → null
estMobile('+237699123456') → true ; estMobile('+237222234567') → false
validerTelephone('', true) → null ; validerTelephone('69912345', false) → 'Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.'
validerTelephone('222 23 45 67', true) → 'Il faut un numéro de mobile (il commence par 6).' ; validerTelephone('6 99 12 34 56', true) → null
masquerTelephone('+237677123456') → '6•• •• •• 56' ; telephoneLisible('+237699123456') → '+237 6 99 12 34 56'
// whatsapp.spec.ts (en français : $localize donne le texte source)
titreCourt('Chambre moderne, douche interne') → 'Chambre moderne'
titreCourt('Très grand appartement lumineux avec vue sur le lac municipal') → 'Très grand appartement lumineux avec vue…'
messageWhatsapp({prenom: 'Brice', titre: 'Chambre moderne, douche interne', quartier: 'Melen', reference: 'BN-4821', periode: 'mois',
    arrivee: null, depart: null, questions: []}, 'fr')
    → 'Bonjour Brice, je vous contacte depuis BailleurNet pour «\u00a0Chambre moderne\u00a0» à Melen (réf. BN-4821). Le logement est-il toujours libre\u00a0? Quand puis-je le visiter\u00a0?'
messageWhatsapp({prenom: 'Nadine', titre: 'Studio meublé lumineux', quartier: 'Bastos', reference: 'BN-2317', periode: 'nuit',
    arrivee: '2027-01-08', depart: '2027-01-11', questions: []}, 'fr')
    → 'Bonjour Nadine, votre logement «\u00a0Studio meublé lumineux\u00a0» à Bastos (réf. BN-2317) est-il libre du 8 au 11 janvier\u00a0? Je l\'ai vu sur BailleurNet.'
même chose sans dates → '… pour «\u00a0Studio meublé lumineux\u00a0» à Bastos (réf. BN-2317). Quelles sont vos disponibilités\u00a0?'
questions ['Le prix se discute-t-il\u00a0?'] → le message finit par ' Le prix se discute-t-il\u00a0?'
lienWhatsapp('+237699123456', 'Bonjour à vous') → 'https://wa.me/237699123456?text=Bonjour%20%C3%A0%20vous'
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les fonctions et le pipe**

- [ ] **Étape 4 : vérifier et traduire**

Run: `npm test`, puis `npm run i18n` et compléter `messages.en.json` (messages et questions en anglais, comme ci-dessus).
Expected: tests verts ; aucun identifiant manquant.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Règles du front : prix, dates, calculs, téléphone et message WhatsApp"
```

### Tâche 6 : Carte d'annonce, rangée et favoris

**Fichiers :**
- Créer : `src/app/regles/{images.ts,images.spec.ts}`, `src/app/ui/photo/photo.ts`, `src/app/ui/carte-annonce/{carte-annonce.ts,carte-annonce.spec.ts}`, `src/app/ui/rangee/{rangee.ts,rangee.spec.ts}`, `src/app/commun/{favoris.service.ts,favoris.service.spec.ts}`

**Interfaces :**
- Consomme : `Carte`, `Stockage` (tâche 2) ; `prix`, `PrixPipe` (tâche 5) ; `bn-icone` (tâche 3).
- Produit :
  - `srcset(tailles: TaillePhoto[]): string` (`'a 400w, b 800w'`) ; `plusGrande(tailles: TaillePhoto[]): string | null` (l'URL la plus large, pour l'aperçu de partage) ;
  - `bn-photo` : entrées `photo: PhotoCarte | null`, `alt: string`, `sizes = '(min-width: 900px) 320px, 100vw'`, `prioritaire = false` ; `<img>` avec `srcset`, `sizes`, `src` (la plus petite taille), `width`, `height`, `decoding="async"`, `loading="lazy"` ou `"eager"` et `fetchpriority="high"` si prioritaire ; fond `photo.color` ; sans photo, un fond `--green-soft` et l'icône `i-camera` ;
  - `bn-carte-annonce` : entrées `annonce: Carte` et `periode: Periode` (requises), `dates: {arrivee: string; depart: string} | null = null`, `prioritaire = false` ; lien vers `/annonce/{reference}/{slug}`, avec en paramètres `periode` (seulement si l'annonce a les deux prix) et les dates données ; contenu des maquettes (`k-title`, `k-meta`, `who`, `k-price`, `k-entry`, `k-note`) :
    - titre ; quartier ; étiquette « Propriétaire » ou « Agent » ;
    - au mois : « 25 000 FCFA » en gras puis « par mois » ; « 100 000 FCFA à l'entrée » (`entry_total`) ; pour un agent dont `commission` > 0, « dont 25 000 FCFA de commission d'agent » ;
    - à la nuit : « 15 000 FCFA » puis « par nuit » ; avec `stay`, « 45 000 FCFA pour 3 nuits » (pluriel ICU) ;
    - le cœur est un `<button>` posé sur la photo, hors du lien, avec `aria-pressed` et le libellé « Ajouter aux favoris » ou « Retirer des favoris » ;
  - `bn-rangee` : entrées `titre`, `lien` (chemin) et `parametres` (paramètres de requête) pour « Tout voir », `annonces: Carte[]`, `periode`, `minimum = 3` ; rien n'est rendu sous `minimum` annonces ; titre `h2`, lien « Tout voir », liste qui défile à l'horizontale (`scroll-snap`) ;
  - `FavorisService` (root) : `refs: Signal<string[]>` (lu dans `bn.favoris`), `estFavori(ref: string): boolean`, `basculer(ref: string): void` (ajout en tête, 50 au plus, la limite de `GET /annonces/lot` ; les plus anciens partent), `synchroniser(enLigne: string[]): number` (garde seulement les références de la liste et renvoie le nombre de retirées). Chaque changement est écrit par `Stockage` ; s'il échoue, l'état en mémoire reste juste. Sur le serveur, la liste est vide.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// images.spec.ts
srcset([{w: 400, url: 'a'}, {w: 800, url: 'b'}]) → 'a 400w, b 800w' ; plusGrande([{w: 400, url: 'a'}, {w: 1600, url: 'c'}]) → 'c'
// carte-annonce.spec.ts
it('au mois, agent') : price_month 25000, entry_total 100000, commission 25000, publisher 'agent'
    → '25\u202f000\u00a0FCFA', 'par mois', '100\u202f000\u00a0FCFA à l\'entrée', 'dont 25\u202f000\u00a0FCFA de commission d\'agent', 'Agent' ;
      lien '/annonce/BN-4821/chambre-moderne'
it('propriétaire : pas de commission') : 'Propriétaire', pas de « commission »
it('à la nuit avec un séjour') : stay {nights: 3, total: 45000}, dates {arrivee: '2027-01-08', depart: '2027-01-11'}
    → '45\u202f000\u00a0FCFA pour 3 nuits' ; lien avec arrivee=2027-01-08 et depart=2027-01-11
it('sans photo') : pas d'<img>, icône i-camera
it('le cœur') : clic → FavorisService.basculer('BN-4821') ; aria-pressed 'true' ; le lien n'est pas suivi
it('jamais « Vérifié »') : le texte de la carte ne contient pas 'Vérifié'
// rangee.spec.ts
it('masquée sous 3 annonces') : 2 annonces → rien ; 3 → h2, 3 cartes et un lien « Tout voir »
// favoris.service.spec.ts
it('basculer ajoute puis retire, et garde la liste') : bn.favoris ['BN-1'] après un ajout, [] après le second clic
it('synchroniser') : ['A', 'B', 'C'], synchroniser(['A', 'C']) → refs ['A', 'C'], renvoie 1
it('50 au plus') : 51 ajouts → 50, le plus ancien est parti
it('stockage plein') : Stockage.ecrire renvoie false → refs reste juste, pas d'exception
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire la photo, la carte, la rangée et les favoris**

Balisage et CSS des cartes de `accueil-complet.html` et `parcours-recherche.html`, sans la pastille `span.verif`.

- [ ] **Étape 4 : vérifier et traduire**

Run: `npm test && npm run i18n`, compléter `messages.en.json`, puis `npm run i18n`.
Expected: tests verts ; aucun identifiant manquant.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Carte d'annonce, rangée et favoris gardés sur le téléphone"
```

### Tâche 7 : Chercher en une phrase : filtres dans l'adresse, voix, champ de recherche

**Fichiers :**
- Créer : `src/app/regles/{filtres-url.ts,filtres-url.spec.ts}`, `src/app/commun/{voix.service.ts,voix.service.spec.ts}`, `src/app/pages/recherche/{champ-recherche.ts,champ-recherche.spec.ts}`

**Interfaces :**
- Consomme : `Filtres`, `Comprehension`, `RechercheApi`, `ErreurApi` (tâche 2).
- Produit :
  - `interface Recherche {filtres: Filtres; q: string | null; nc: string | null; page: number}` ; `FILTRES_VIDES: Filtres` (`periode: 'mois'`, listes vides, le reste à `null`) ;
  - `rechercheDepuisParams(p: Record<string, string | undefined>): Recherche` :
    - `periode` : `mois` ou `nuit`, sinon `mois` ; `type` : une des quatre valeurs, sinon `null` ; `meuble` : `1` → `true`, `0` → `false`, sinon `null` ;
    - `quartier` : liste séparée par des virgules dont on garde les slugs `^[a-z0-9-]{1,60}$`, sans doublon, 10 au plus ; `equipements` : de même avec `^[a-z_]{2,40}$` ;
    - `min` et `max` : entiers `^\d{1,9}$`, sinon `null` ; si `min` dépasse `max`, les deux sont retirés ;
    - `arrivee` et `depart` : dates `AAAA-MM-JJ` qui existent ; si l'une manque, si le départ n'est pas après l'arrivée ou au-delà de 90 nuits, les deux sont retirées ;
    - `page` : entier d'au moins 1, sinon 1 ; `q` et `nc` : texte coupé à 200 caractères, `null` si vide ;
    - les slugs et les codes inconnus restent : l'API les ignore, et les étiquettes ne montrent que ceux du référentiel (tâche 9) ;
  - `paramsDepuisRecherche(r: Recherche): Record<string, string>` : clés dans l'ordre `q`, `periode`, `type`, `meuble`, `quartier`, `min`, `max`, `equipements`, `arrivee`, `depart`, `nc`, `page` ; valeurs vides omises ; `periode` toujours présente ; `page` omise quand elle vaut 1 ;
  - `rechercheDepuisComprehension(c: Comprehension, phrase: string): Recherche` : `periode` de la réponse, ou bien `nuit` si `tabs.mois` vaut 0 et `tabs.nuit` plus de 0, sinon `mois` ; `quartier` en slugs ; `nuits` sans dates n'est pas repris ; `nc` = `non_compris` ; `q` = la phrase ; page 1 ;
  - `VoixService` (root) : `disponible: Signal<boolean>`, vrai seulement dans le navigateur après le premier rendu, si le jeton `FABRIQUE_RECONNAISSANCE` (par défaut `SpeechRecognition` ou `webkitSpeechRecognition`) donne un constructeur ; `ecouter(): Observable<string>` : langue `fr-FR` ou `en-GB` selon `LOCALE_ID`, `interimResults: true`, émet le texte reconnu au fil de la dictée et se termine avec elle ; `arreter(): void` ;
  - `bn-champ-recherche` : entrées `phrase = ''` et `exemples = false` ;
    - libellé visuellement caché « Décrivez le logement que vous cherchez », texte d'exemple « Ex. : chambre moderne à Melen, moins de 40 000 par mois », `<input type="search" enterkeyhint="search" autocomplete="off" maxlength="200">`, bouton « Chercher » ;
    - bouton micro, seulement si `voix.disponible()` (donc jamais dans le HTML du serveur) : libellé « Dicter la recherche », ou « Arrêter la dictée » pendant l'écoute, avec `aria-pressed` ; le texte reconnu remplit le champ et la recherche ne part pas toute seule (conception 5.3) ;
    - avec `exemples`, deux boutons « Studio meublé à Bastos pour le week-end » et « Appartement à Odza avec forage », qui remplissent le champ et lancent la recherche ;
    - envoi : phrase vide → `/recherche?periode=mois` ; sinon `comprendre(phrase)` puis `router.navigate(['/recherche'], {queryParams: paramsDepuisRecherche(rechercheDepuisComprehension(c, phrase))})` ; pendant l'appel, bouton désactivé, texte « Recherche… » et `aria-busy` ; si l'appel échoue, la recherche part quand même avec `{q: phrase, periode: 'mois', nc: phrase}`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// filtres-url.spec.ts
it('lit une adresse complète') : {q: 'chambre à Melen', periode: 'mois', type: 'chambre', meuble: '1', quartier: 'melen,obili', min: '20000',
    max: '40000', equipements: 'forage,wifi', page: '2'} → filtres {periode: 'mois', type: 'chambre', meuble: true, quartier: ['melen', 'obili'],
    min: 20000, max: 40000, equipements: ['forage', 'wifi'], arrivee: null, depart: null}, q 'chambre à Melen', page 2
it('ignore les valeurs bricolées') : {periode: 'semaine', type: 'chateau', meuble: 'peut-etre', quartier: 'Melen;DROP,ok-slug', min: 'abc',  // Review Focus 5
    max: '-5', equipements: '<b>', page: '0', arrivee: '2027-13-40'} → periode 'mois', type null, meuble null, quartier ['ok-slug'],
    min null, max null, equipements [], page 1, arrivee null, depart null
it('min plus grand que max : les deux partent') : {min: '50000', max: '20000'} → min null, max null
it('dates à l\'envers ou séjour trop long : retirées') : {arrivee: '2027-01-11', depart: '2027-01-08'} et {arrivee: '2027-01-01', depart: '2027-04-02'}
    → arrivee null, depart null
it('aller-retour') : p = {q: 'studio', periode: 'nuit', quartier: 'bastos', arrivee: '2027-01-08', depart: '2027-01-11'}
    → paramsDepuisRecherche(rechercheDepuisParams(p)) deep-égal à p
it('ordre fixe, sans les vides') : Object.keys(paramsDepuisRecherche(…)) → ['q', 'periode', 'type', 'quartier', 'max']
it('depuis « comprendre »') : filters {periode: null, type: 'chambre', meuble: null, quartier: [{slug: 'melen', name: 'Melen'}], min: null,
    max: 40000, arrivee: null, depart: null, nuits: null, equipements: [], non_compris: 'moderne'}, tabs {mois: 14, nuit: 2},
    phrase 'chambre moderne à Melen, moins de 40 000' → periode 'mois', quartier ['melen'], max 40000, nc 'moderne', q = la phrase
it('onglet nuit quand il n\'y a que des nuits') : periode null, tabs {mois: 0, nuit: 3} → 'nuit'
// voix.service.spec.ts
it('indisponible sans reconnaissance vocale') : FABRIQUE_RECONNAISSANCE → null ⇒ disponible() false
it('dicte en français') : fausse reconnaissance ⇒ lang 'fr-FR' ; onresult 'studio à Bastos' → émis ; onend → terminé
// champ-recherche.spec.ts (RechercheApi simulé, Router espionné)
it('comprend la phrase puis ouvre les résultats') : 'chambre à Melen' + Entrée → comprendre('chambre à Melen') ;
    navigate(['/recherche'], {queryParams: {q: 'chambre à Melen', periode: 'mois', quartier: 'melen'}})
it('sans réponse de l\'API, la recherche part quand même') : comprendre lève ErreurApi code 'reseau'
    → queryParams {q: 'chambre à Melen', periode: 'mois', nc: 'chambre à Melen'}
it('le micro n\'apparaît que si la voix est disponible')
it('la dictée remplit le champ sans lancer la recherche') : la voix émet 'studio à Bastos' → valeur 'studio à Bastos' ; comprendre non appelé
it('un exemple lance la recherche') : clic sur « Appartement à Odza avec forage » → comprendre('Appartement à Odza avec forage')
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les filtres de l'adresse, la voix et le champ**

- [ ] **Étape 4 : vérifier et traduire**

Run: `npm test && npm run i18n`, compléter `messages.en.json`, puis `npm run i18n`.
Expected: tests verts ; aucun identifiant manquant.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Recherche en une phrase : filtres dans l'adresse, dictée et champ de recherche"
```

### Tâche 8 : Accueil

**Fichiers :**
- Créer : `src/app/regles/{quartiers.ts,quartiers.spec.ts}`, `src/app/pages/accueil/{accueil.ts,accueil.html,accueil.css,accueil.spec.ts}`
- Modifier : `src/app/app.routes.ts` (chemin `''`), `src/app/app.routes.server.ts` (`''` en `RenderMode.Server`)

**Interfaces :**
- Consomme : `AnnoncesApi.rechercher`, `ReferentielService` (tâche 2) ; `Seo` (tâche 4) ; `bn-rangee` (tâche 6) ; `bn-champ-recherche`, `FILTRES_VIDES` (tâche 7).
- Produit :
  - `quartiersPopulaires(quartiers: Quartier[], n = 8): Quartier[]` : quartiers de la carte (`map` non nul, `parent` nul), du plus fourni au moins fourni (`stats.mois.count + stats.nuit.count`), à égalité par nom (`localeCompare` en français) ;
  - `Accueil` (`bn-accueil`), de haut en bas (conception 5.1, `accueil-complet.html`) :
    1. `h1` « Que cherchez-vous ? », `bn-champ-recherche` avec ses exemples, sous-ligne « Annonces relues par notre équipe, à Yaoundé. La visite est toujours gratuite. » ;
    2. « Ou partez d'un quartier » : `quartiersPopulaires(referentiel.quartiers())`, liens `/recherche?periode=mois&quartier={slug}` ;
    3. `bn-rangee` « Meublés à la nuit » : `rechercher({...FILTRES_VIDES, periode: 'nuit'}, 1, 10)`, « Tout voir » vers `/recherche?periode=nuit` ;
    4. bandeau jaune (`--taxi`), seul élément voyant de la page : « La visite est toujours gratuite. » puis « Personne n'a le droit de vous faire payer une visite sur BailleurNet. Si on vous le demande, signalez l'annonce : nous la retirons. », et le lien « Comment signaler une annonce » (`/comment-ca-marche#signaler`) ;
    5. `bn-rangee` « Logements au mois » (`periode: 'mois'`, 10 annonces), « Tout voir » vers `/recherche?periode=mois` ;
    6. encadré « Vous louez un logement ou un meublé ? », « Publiez votre annonce en quelques minutes. Les intéressés vous écrivent directement sur WhatsApp. », bouton « Publier une annonce » (`/publier`) ;
    7. la place de la carte « Installer BailleurNet » (tâche 14) ;
  - sur téléphone, une barre compacte fixée en haut apparaît quand le champ principal sort de l'écran (`IntersectionObserver`, dans le navigateur seulement) : un bouton « Que cherchez-vous ? » qui remonte en haut et place le focus dans le champ ;
  - une rangée qui ne se charge pas est masquée, comme une rangée de moins de 3 annonces ; la page répond 200 ;
  - `Seo.definir({titre: 'Location de chambres, studios et meublés à Yaoundé', description: 'Chambres, studios, appartements et meublés à louer à Yaoundé, au mois ou à la nuit. Annonces relues par notre équipe ; la visite est toujours gratuite.', chemin: '/'})`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// quartiers.spec.ts
it('les plus fournis d\'abord, puis par nom') : Melen (14 + 2), Bastos (3 + 5), Odza (0 + 0), Essos (4 + 4), Obili (parent melen)
    → ['melen', 'bastos', 'essos', 'odza']
it('8 au plus')
// accueil.spec.ts (AnnoncesApi et ReferentielService simulés)
it('les sections suivent l\'ordre de la conception') : champ, « Ou partez d'un quartier », « Meublés à la nuit », « La visite est toujours gratuite. »,
    « Logements au mois », « Vous louez un logement ou un meublé ? », dans cet ordre dans le DOM
it('une rangée de moins de 3 annonces est masquée') : nuit → 2 cartes, mois → 5 → pas de « Meublés à la nuit » ; « Logements au mois » présent
it('API arrêtée : la page reste, sans rangées') : les deux appels lèvent ErreurApi code 'delai'                         // Review Focus 1
    → champ et bandeau présents, aucune rangée, aucune erreur levée
it('10 annonces à la nuit, 10 au mois') : rechercher appelé avec periode 'nuit' puis 'mois', page 1, parPage 10
it('raccourci de quartier') : lien '/recherche?periode=mois&quartier=melen'
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire l'accueil et sa route**

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis :
```bash
npm run build
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s http://127.0.0.1:4310/ | grep -o '\[Démo\]' | wc -l
kill $P
```
Puis `npm start`, ouvrir `http://127.0.0.1:4200` à 375 px et à 1280 px.
Expected: tests verts ; au moins 6 annonces « [Démo] » dans le HTML rendu par le serveur ; la page suit `accueil-complet.html` ; à 375 px, la barre compacte apparaît en faisant défiler.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Accueil : recherche, quartiers, rangées, bandeau de confiance et encadré bailleurs"
```

### Tâche 9 : Résultats : onglets, étiquettes, filtres, liste, recherche vide

**Fichiers :**
- Créer : `src/app/regles/{etiquettes.ts,etiquettes.spec.ts}`, `src/app/ui/feuille/{feuille.ts,feuille.spec.ts}`, `src/app/ui/pagination/pagination.ts`, `src/app/pages/recherche/{recherche.ts,recherche.html,recherche.css,recherche.spec.ts,panneau-filtres.ts,panneau-filtres.spec.ts}`
- Modifier : `src/app/app.routes.ts` (`recherche`), `src/app/app.routes.server.ts` (`recherche` en `RenderMode.Server`)

**Interfaces :**
- Consomme : `Recherche`, `rechercheDepuisParams`, `paramsDepuisRecherche`, `bn-champ-recherche` (tâche 7) ; `quartiersPopulaires` (tâche 8) ; `AnnoncesApi.rechercher`, `ReferentielService`, `ErreurApi`, `estIndisponible` (tâche 2) ; `bn-carte-annonce` (tâche 6) ; `Seo` (tâche 4) ; `prix`, `plageDates` (tâche 5).
- Produit :
  - `etiquettes.ts` :
    - `type CleEtiquette = 'type' | 'meuble' | 'quartier' | 'min' | 'max' | 'dates' | 'equipement' | 'nc'` ; `interface Etiquette {cle: CleEtiquette; valeur: string | null; texte: string}` ;
    - `etiquettes(r: Recherche, ref: {nomQuartier(slug: string): string | null; libelleEquipement(code: string): string | null}, locale: string): Etiquette[]`, dans cet ordre : type (« Chambre », « Studio », « Appartement », « Maison ») ; « Meublé » ou « Non meublé » ; un quartier par étiquette (son nom) ; « 20 000 FCFA min » ; « 40 000 FCFA max » ; les dates (`plageDates`) ; un équipement par étiquette (son libellé) ; « Pas compris : « moderne » ». Un slug ou un code inconnu du référentiel ne donne pas d'étiquette ;
    - `sansEtiquette(r: Recherche, e: Etiquette): Recherche` : retire ce seul filtre (pour un quartier ou un équipement, cette seule valeur ; pour les dates, les deux), et revient à la page 1 ;
    - `titreRecherche(r: Recherche, nomQuartier: (slug: string) => string | null): string` : « Logements au mois » ou « Meublés à la nuit », puis « à {quartier} » s'il y a un seul quartier connu, sinon « à Yaoundé » ;
  - `bn-feuille` : un `<dialog>` ouvert par `ouvrir()` (`showModal()`) et fermé par `fermer()`, par Échap, par le bouton « Fermer » (icône `i-close`) ou par un clic sur le fond ; entrée `titre` (le `h2`, relié par `aria-labelledby`) ; sortie `fermee` ; contenu projeté. Sous 900 px, une feuille qui monte du bas (`max-height: 90dvh`) ; à partir de 900 px, un panneau de 420 px à droite. Le focus revient au bouton qui l'a ouverte ;
  - `bn-pagination` : entrées `page` et `derniere` ; liens « Précédente » et « Suivante » (`queryParamsHandling: 'merge'`, `page` retirée pour la page 1) et « Page 2 sur 5 » ; rien sous 2 pages ;
  - `bn-panneau-filtres` : entrées `filtres: Filtres` et `section: 'type' | 'meuble' | 'quartier' | 'prix' | 'dates' | 'equipement' | null` (la section qui reçoit le focus à l'ouverture) ; sortie `appliquer: Filtres`. Un formulaire Signal Forms :
    - « Type de logement » : Tous, Chambre, Studio, Appartement, Maison ; « Meublé » : Peu importe, Meublé, Non meublé ;
    - « Quartiers » : champ « Chercher un quartier » (sans tenir compte des accents ni des majuscules) et cases à cocher de tous les quartiers du référentiel, triés par nom ;
    - « Prix » : « Minimum (FCFA) » et « Maximum (FCFA) », `inputmode="numeric"`, avec l'aide « Prix par mois » ou « Prix par nuit » selon l'onglet ; erreur « Le maximum doit dépasser le minimum. » ;
    - « Dates », à la nuit seulement : « Arrivée » et « Départ » (`type="date"`) ; erreurs « La date de départ doit suivre celle d'arrivée. » et « 90 nuits au plus. » ;
    - « Équipements » : cases à cocher, chargées par `chargerEquipements()` à l'ouverture ;
    - boutons « Effacer » (tout sauf l'onglet) et « Voir les annonces » (n'émet rien tant qu'une erreur reste) ;
  - `Recherche` (`bn-recherche`), route `recherche` :
    - `recherche = computed(() => rechercheDepuisParams(paramètres de l'adresse))` ; résultats par `rxResource` sur `rechercher(filtres, page)` ;
    - en haut, `bn-champ-recherche` avec `phrase = q` ; puis deux onglets en liens, « Au mois » et « À la nuit », chacun avec son nombre (`meta.tabs`), qui gardent les filtres et reviennent à la page 1 ; l'onglet courant porte `aria-current="page"` ;
    - les étiquettes : leur texte ouvre la feuille des filtres sur la bonne section, leur × (libellé « Retirer le filtre {texte} ») navigue vers `paramsDepuisRecherche(sansEtiquette(...))` ; à partir de 900 px, le libellé « Compris : » et le bouton « Plus de filtres » ; dessous, le bouton « Filtres » avec le nombre de filtres actifs ;
    - si une partie de la phrase n'a pas été comprise (`nc`) et qu'aucun quartier n'est filtré : « Ou choisissez un quartier » et les raccourcis `quartiersPopulaires(referentiel.quartiers())` (tâche 8), qui ajoutent ce quartier à la recherche ;
    - la ligne `{n, plural, =0 {Aucune annonce} =1 {1 annonce} other {{n} annonces, les plus récentes d'abord}}` ;
    - les cartes (`periode` de l'onglet, dates de l'adresse ; les deux premières `prioritaire`), puis `bn-pagination` ;
    - recherche vide : « Aucune annonce ne correspond pour l'instant. », puis « Essayez sans l'un de vos filtres : » et, pour chaque clé de `without_filter` qui vaut plus de 0, un bouton « Sans « {textes des étiquettes de cette clé, séparés par des virgules} » : {n, plural, =1 {1 annonce} other {{n} annonces}} » qui retire ce filtre ; puis, si `neighbors.data` n'est pas vide, « Dans les quartiers voisins : {noms} » et ces cartes ; sinon le lien « Voir toutes les annonces » (même onglet, sans filtre) ;
    - API en échec : « Les annonces ne peuvent pas s'afficher pour l'instant. Vérifiez votre connexion, puis réessayez. » et le bouton « Réessayer » (`reload()`) ; sur le serveur, `RESPONSE_INIT.status = 503` si `estIndisponible` ;
    - `Seo.definir({titre: titreRecherche(...), chemin: '/recherche', indexer: false})` ;
    - à chaque changement de filtres, de page ou d'onglet : `router.navigate(['/recherche'], {queryParams: paramsDepuisRecherche(...)})`, sans fusion ; la phrase `q` reste ;
    - une colonne vide à droite à partir de 900 px, où la tâche 10 pose la carte.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// etiquettes.spec.ts (nomQuartier : melen → 'Melen' ; libelleEquipement : forage → 'Forage' ; autres → null)
it('les étiquettes, dans l\'ordre, sans les valeurs inconnues') :                                               // Review Focus 5
    filtres {periode: 'nuit', type: 'chambre', meuble: true, quartier: ['melen', 'inconnu'], min: 20000, max: 40000,
    equipements: ['forage', 'zzz'], arrivee: '2027-01-08', depart: '2027-01-11'}, nc 'moderne'
    → textes ['Chambre', 'Meublé', 'Melen', '20\u202f000\u00a0FCFA min', '40\u202f000\u00a0FCFA max', 'Du 8 au 11 janv.', 'Forage',
      'Pas compris\u00a0: «\u00a0moderne\u00a0»']
it('retirer un quartier ne retire que lui') : quartier ['melen', 'obili'], page 3, sansEtiquette({cle: 'quartier', valeur: 'melen'})
    → quartier ['obili'], page 1
it('retirer les dates retire les deux') : → arrivee null, depart null
it('titre') : titreRecherche(periode 'nuit', quartier ['melen']) → 'Meublés à la nuit à Melen' ; sans quartier, au mois → 'Logements au mois à Yaoundé'
// feuille.spec.ts
it('s\'ouvre en modale et se ferme par le bouton') : ouvrir() → dialog.open true ; clic sur « Fermer » → open false, fermee émis
// panneau-filtres.spec.ts
it('applique les filtres') : coche « Studio » et Bastos, maximum 30000 → appliquer émet {…, type: 'studio', quartier: ['bastos'], max: 30000, periode: 'mois'}
it('maximum sous le minimum : message, rien n\'est émis') : 50000 et 20000 → « Le maximum doit dépasser le minimum. »
it('les dates seulement à la nuit') : periode 'mois' → pas de champ « Arrivée »
it('Effacer garde l\'onglet') : periode 'nuit' → appliquer émet {...FILTRES_VIDES, periode: 'nuit'}
// recherche.spec.ts (AnnoncesApi, ReferentielService et Router simulés)
it('lit l\'adresse et n\'envoie que des valeurs valides') : {periode: 'mois', type: 'chambre', max: 'abc', quartier: 'melen', page: '0'}  // Review Focus 5
    → rechercher appelé avec filtres {…, type: 'chambre', quartier: ['melen'], max: null}, page 1 ; la page s'affiche
it('les onglets et leur nombre') : meta.tabs {mois: 14, nuit: 2} → « Au mois » 14, « À la nuit » 2 ; le lien « À la nuit » a periode=nuit,
    garde quartier=melen et n'a pas de page
it('retirer une étiquette') : × de « Melen » → navigate(['/recherche'], {queryParams: {q: …, periode: 'mois', type: 'chambre'}})
it('la ligne du nombre') : total 14 → '14 annonces, les plus récentes d\'abord'
it('partie non comprise : raccourcis de quartier') : nc 'moderne', sans quartier → « Ou choisissez un quartier » ; un clic sur Melen
    → navigate avec quartier 'melen' et le reste inchangé ; avec quartier=melen dans l'adresse → pas de raccourcis
it('rien ne correspond') : total 0, without_filter {quartier: 3, max: 0}, neighbors {quartiers: [{slug: 'obili', name: 'Obili'}], data: [une carte]}
    → « Aucune annonce ne correspond pour l'instant. », un bouton « Sans «\u00a0Melen\u00a0» : 3 annonces », aucun bouton pour max,
      « Dans les quartiers voisins : Obili » et une carte
it('API arrêtée : message, Réessayer et 503') : rechercher lève ErreurApi statut 0, code 'delai' ; RESPONSE_INIT fourni          // Review Focus 1
    → texte 'Les annonces ne peuvent pas s\'afficher pour l\'instant.', init.status 503 ; clic sur « Réessayer » → rechercher appelé une 2e fois
it('jamais indexée') : Seo.definir appelé avec indexer false
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les étiquettes, la feuille, la pagination, le panneau des filtres et la page**

Balisage et CSS de `parcours-recherche.html` (onglets, étiquettes, cartes, feuille des filtres), avec les écarts des Global Constraints.

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis :
```bash
npm run build
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:4310/recherche?periode=mois&max=abc&page=0&type=chateau'
curl -s 'http://127.0.0.1:4310/recherche?periode=mois' | grep -o 'annonces, les plus récentes d.abord'
kill $P
PORT=4310 API_URL_INTERNE=http://127.0.0.1:9 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:4310/recherche?periode=mois'
kill $P
```
Expected: tests verts ; `200` ; la ligne du nombre ; puis `503` quand l'API ne répond pas (rien n'écoute sur le port 9).

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Résultats : onglets, étiquettes, filtres, pagination et recherche vide"
```

### Tâche 10 : Carte des quartiers

**Fichiers :**
- Créer : `src/app/regles/{carte.ts,carte.spec.ts}`, `src/app/commun/{ecran.ts,ecran.spec.ts}`, `src/app/pages/carte-quartiers/{fond-yaounde.ts,carte-quartiers.ts,carte-quartiers.html,carte-quartiers.css,carte-quartiers.spec.ts,mini-carte.ts,mini-carte.spec.ts}`
- Modifier : `src/app/pages/recherche/{recherche.ts,recherche.html,recherche.css,recherche.spec.ts}`

**Interfaces :**
- Consomme : `ReferentielService.quartiersCarte`, `Quartier`, `StatsOnglet` (tâche 2) ; `nombre` (tâche 5) ; la page `bn-recherche` (tâche 9).
- Produit :
  - `EcranService` (root) : `large: Signal<boolean>`, vrai si `matchMedia('(min-width: 900px)')` correspond, mis à jour à chaque changement ; faux sur le serveur ;
  - `carte.ts` :
    - `CADRE_LARGE = '115 -7 450 575'` (avec `preserveAspectRatio="xMidYMid meet"`) et `CADRE_ETROIT = '110 70 460 410'` (avec `"xMidYMin meet"`) : les deux cadres montrent les 13 quartiers ;
    - `largeurPastille(texte: string, choisie: boolean): number` = `max(36, round(longueur × 7,6 + 14))`, plus 12 si choisie ;
    - `textePastille(stats: StatsOnglet | null | undefined, locale: string): {texte: string; genre: 'prix' | 'nombre'} | null` : la médiane par `nombre()` si elle existe ; sinon le nombre d'annonces s'il dépasse 0 ; sinon `null` ;
    - `cadreMiniCarte(x: number, y: number): string` = `${x - 120} ${y - 57} 300 92` ;
  - `bn-fond-yaounde` (sélecteur `g[bnFondYaounde]`, posé dans un `<svg>`) : le groupe `g#ybase` de `parcours-recherche.html` (collines, lac, grands axes), sans les `<text>` des quartiers ; gabarit écrit en éléments `svg:` (`<svg:path>`…), puisque le composant vit dans un `<svg>` ;
  - `bn-carte-quartiers` : entrées `quartiers: Quartier[]`, `periode: Periode`, `choisi: string | null` ; sortie `choisir: string | null` ;
    - `<svg role="group" aria-label="Carte des quartiers de Yaoundé">`, cadre `CADRE_LARGE` ou `CADRE_ETROIT` selon `EcranService.large()` ;
    - pour chaque quartier, son nom en `<text>` à (x, y) ; et, si `textePastille` n'est pas nul, une pastille placée à `translate(x, y − 24)`, qui est un bouton (`role="button"`, `tabindex="0"`, Entrée et Espace) avec `aria-pressed` et le libellé « Melen : loyer médian 38 000 FCFA par mois », « Bastos : prix médian 15 000 FCFA par nuit » ou « Odza : 3 annonces » ;
    - pastille normale : `rect` de largeur `largeurPastille`, `x = -w/2`, `y = -13`, hauteur 25, `rx = 12.5`, fond blanc, filet `#C9D7CC`, texte à `y = 4.5`, `#142A1E`, Figtree 13 gras ; pastille d'un nombre : fond `var(--green-soft)`, texte vert ; pastille choisie : hauteur 31, `rx = 15.5`, fond `#142A1E`, texte blanc 14 px à `y = 5`, et la pointe `<path d="M-6 15l6 7 6-7z">` ;
    - toucher une pastille émet son slug ; toucher la pastille choisie émet `null` ;
    - sous la carte, la légende : au mois « Loyer médian par mois, en FCFA. Pastille verte : moins de 5 annonces, leur nombre. » ; à la nuit « Prix médian par nuit, en FCFA. Pastille verte : moins de 5 annonces, leur nombre. » ;
  - `bn-mini-carte` (pour la fiche, tâche 11) : entrées `x`, `y`, `nom` ; `<svg>` de cadre `cadreMiniCarte(x, y)`, le fond, un cercle en (x, y − 12) de rayon 30, fond `rgba(23, 114, 69, .16)`, filet `#177245`, et le nom ; `role="img"` et `aria-label` « {nom} sur la carte de Yaoundé » ;
  - dans `bn-recherche` :
    - `choisi` = le quartier du filtre s'il y en a un seul et qu'il est sur la carte, sinon `null` ; `choisir(slug)` navigue avec `quartier: slug ? [slug] : []`, page 1 : il remplace le filtre de quartier ;
    - à partir de 900 px, la carte occupe la colonne de droite, collée en haut en défilant (`position: sticky`) ;
    - sous 900 px, un bouton flottant « Carte » (`i-map`) au-dessus de la barre du bas fait passer à la carte, puis « Liste » (`i-list`) revient à la liste ; quand un quartier est choisi sur la carte, un panneau en bas donne son nom, `{n, plural, =1 {1 annonce} other {{n} annonces}}` suivi de « au mois » ou « à la nuit » (les `stats` de l'onglet), la première carte des résultats, et le bouton « Voir les {n} à {quartier} » (« Voir l'annonce à {quartier} » pour une seule) qui revient à la liste ;
    - si `quartiersCarte()` est vide (ville sans carte) : ni carte ni bouton « Carte ».

Positions des noms, données par l'API (`map`) et reprises des maquettes, pour contrôle visuel : Bastos 300,146 ; Tsinga 205,176 ; Nlongkak 335,216 ; Etoa-Meki 410,200 ; Omnisport 480,176 ; Ngousso 528,120 ; Essos 455,272 ; Centre-ville 305,296 ; Melen 180,304 ; Ngoa-Ekellé 212,356 ; Mvog-Mbi 334,388 ; Biyem-Assi 150,438 ; Odza 455,466 (le lac municipal, 242,297, fait partie du fond).

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// carte.spec.ts
largeurPastille('38 000', false) → 60 ; largeurPastille('38 000', true) → 72 ; largeurPastille('3', false) → 36
textePastille({count: 14, median: 38000}, 'fr') → {texte: '38\u202f000', genre: 'prix'} ; textePastille({count: 3, median: null}, 'fr') → {texte: '3', genre: 'nombre'}
textePastille({count: 0, median: null}, 'fr') → null ; textePastille(null, 'fr') → null
cadreMiniCarte(180, 304) → '60 247 300 92'
// ecran.spec.ts
it('faux sur le serveur') ; it('suit matchMedia') : matches true → large() true ; événement change matches false → false
// carte-quartiers.spec.ts
it('une pastille par quartier qui a des annonces') : Melen mois {14, 38000}, Bastos mois {3, null}, Odza mois {0, null}
    → pastilles '38 000' et '3' (celle de Bastos de genre nombre) ; « Odza » écrit sans pastille ni bouton
it('l\'onglet nuit change les chiffres et la légende') : Bastos nuit {6, 15000} → '15 000', légende « Prix médian par nuit, en FCFA. … »
it('choisir, puis enlever') : clic sur Melen → choisir émet 'melen' ; avec choisi 'melen', clic → émet null
it('au clavier') : Entrée sur la pastille de Bastos → émet 'bastos' ; son aria-label 'Bastos : 3 annonces'
it('le cadre suit l\'écran') : EcranService.large() false → viewBox '110 70 460 410' ; true → '115 -7 450 575'
// mini-carte.spec.ts
it('cercle sur le quartier') : x 180, y 304 → viewBox '60 247 300 92', cercle cx 180, cy 292, r 30
// recherche.spec.ts (ajouts)
it('toucher Melen remplace le filtre de quartier') : quartier=bastos,essos → navigate avec quartier 'melen', sans page
it('ville sans carte : ni carte ni bouton Carte') : quartiersCarte() → []
it('téléphone : la carte, puis le panneau du quartier') : large() false ; clic sur « Carte » → carte affichée ; choix de Melen (mois {14, 38000})
    → panneau « Melen », « 14 annonces au mois », bouton « Voir les 14 à Melen » ; avec une seule annonce → « Voir l'annonce à Melen »
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire l'écran, les règles de la carte, le fond, la carte, la mini-carte, et les brancher sur les résultats**

Copier `g#ybase` depuis `parcours-recherche.html` (sans les `<text>` des quartiers) ; les couleurs du fond restent celles de la maquette.

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm start` et ouvrir `http://127.0.0.1:4200/recherche?periode=mois` à 1280 px puis à 375 px.
Expected: tests verts ; à 1280 px, la carte à droite avec les pastilles des annonces de démonstration ; à 375 px, le bouton « Carte » montre les 13 quartiers sans en couper un ; toucher Melen filtre la liste et ouvre le panneau du quartier ; tout se fait aussi au clavier.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Carte des quartiers : pastilles des prix médians, choix du quartier, mini-carte"
```

### Tâche 11 : Fiche d'une annonce

**Fichiers :**
- Créer : `src/app/pages/fiche/{fiche.ts,fiche.html,fiche.css,fiche.spec.ts,galerie.ts,galerie.spec.ts,vrai-prix.ts,vrai-prix.spec.ts}`
- Modifier : `src/app/app.routes.ts` et `src/app/app.routes.server.ts` (`annonce/:ref` et `annonce/:ref/:slug`, en `RenderMode.Server`), `src/app/ui/barre-mobile/barre-mobile.ts`

**Interfaces :**
- Consomme : `AnnoncesApi.fiche`, `similaires`, `vue`, `Stockage`, `estIntrouvable`, `estIndisponible` (tâche 2) ; `Seo` (tâche 4) ; `ilYA`, `anciennete`, `calculerSejour`, `prix` (tâche 5) ; `bn-photo`, `plusGrande`, `bn-rangee`, `FavorisService` (tâche 6) ; `iconeEquipement` (tâche 3) ; `bn-mini-carte` (tâche 10) ; `Introuvable` (tâche 1).
- Produit :
  - `bn-galerie` : entrées `photos: PhotoCarte[]` et `titre` ; bande qui défile à l'horizontale (`scroll-snap`), première photo `prioritaire` avec `sizes="(min-width: 900px) 60vw, 100vw"` ; compteur « 2 / 6 » mis à jour au défilement ; boutons « Photo précédente » et « Photo suivante » à partir de 900 px ; flèches du clavier ; `alt` = « {titre}, photo {i} sur {n} » ;
  - `bn-vrai-prix` : entrées `fiche: Fiche`, `periode: Periode`, `dates: {arrivee: string; depart: string} | null` ; sortie `datesChangees` ; titre « Le vrai prix » :
    - au mois : « Loyer » et « 25 000 FCFA par mois » ; « À verser à l'entrée » : « Avance : 2 mois », « Caution : 1 mois », « Commission de l'agent » (si elle dépasse 0), chacune avec son montant (`fiche.entry`) ; « Total à l'entrée » ;
    - à la nuit : « 15 000 FCFA par nuit » (et « 90 000 FCFA la semaine » s'il y a un prix à la semaine) ; deux champs « Arrivée » et « Départ » (`type="date"`, pas avant aujourd'hui) ; avec des dates valables, `calculerSejour(...)` donne « 3 nuits », « Caution » (si elle existe) et « À prévoir », puis « C'est le propriétaire qui confirme si les dates sont libres. » (ou « l'agent ») : les dates ne filtrent rien avant le projet 4 ; sans dates, « Choisissez vos dates pour voir le total. » ; départ avant l'arrivée, « La date de départ doit suivre celle d'arrivée. » ;
  - `Fiche` (`bn-fiche`) : entrées de route `ref` et `slug` ; paramètres `periode`, `arrivee`, `depart` ;
    - charge `fiche(ref en majuscules, dates)` par `rxResource` ;
    - mise en page de `fiche-annonce.html` : la galerie avec le cœur des favoris et « Partager » (`navigator.share` s'il existe, sinon copie du lien et message « Lien copié ») ; type, et « Publié {ilYA(published_at)} » ; titre `h1` ; quartier et repère ; qui publie : « {prénom} {initiale}. », « Propriétaire » ou « Agent », « Sur BailleurNet depuis {n} mois » ou « depuis {n} ans » (`anciennete`, pluriels ICU), ou « Nouveau sur BailleurNet » à 0 mois ; `bn-vrai-prix` ; les équipements (icône et libellé selon la langue) ; la description repliée à 6 lignes avec « Lire la suite » et « Réduire » au-delà de 300 caractères ; `bn-mini-carte` si `quartier.map` existe, avec « L'adresse exacte vous est donnée par le propriétaire » (ou « par l'agent ») ; le rappel jaune « La visite est gratuite. Ne versez rien avant d'avoir visité. » avec le bouton « Signaler l'annonce » ; `bn-rangee` « Annonces similaires » (`similaires(ref, periode)`, au moins 1 annonce, « Tout voir » vers les résultats du quartier) ;
    - à partir de 900 px, un encadré collé à droite avec le prix et le bouton « Contacter » ; sous 900 px, une barre fixée en bas avec le prix et « Contacter », et `bn-barre-mobile` se masque sur les adresses qui commencent par `/annonce/` (« Contacter » et « Signaler l'annonce » s'ouvrent à la tâche 12) ;
    - si l'annonce a les deux prix, une bascule « Au mois » et « À la nuit » ; sinon la période de son seul prix ; les dates et la période vont dans l'adresse (`replaceUrl`) ;
    - adresse canonique `/annonce/{reference}/{slug}` : une référence en minuscules ou un slug absent ou ancien affichent la fiche quand même ; dans le navigateur, `Location.replaceState` remet l'adresse canonique, paramètres compris ;
    - 404 (`estIntrouvable`) : `<bn-introuvable>` à la place, qui pose le statut 404 ; API en échec (`estIndisponible`) : « Cette annonce ne peut pas s'afficher pour l'instant. Réessayez dans un moment. », « Réessayer » et, sur le serveur, `RESPONSE_INIT.status = 503` ;
    - une vue est comptée une fois par session, dans le navigateur seulement (`afterNextRender`) : si la référence n'est pas dans `bn.vues`, `vue(ref)`, puis la référence y est ajoutée ; une erreur est ignorée ;
    - `Seo.definir({titre: title, description: « {Type} à {quartier}, {prix} par mois (ou par nuit). Publié par le propriétaire (ou l'agent) sur BailleurNet. », chemin: '/annonce/{reference}/{slug}', image: plusGrande(sizes de la première photo), type: 'article'})`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// galerie.spec.ts
it('compteur, boutons et textes alternatifs') : 3 photos, titre 'Studio meublé lumineux' → « 1 / 3 » ; clic sur « Photo suivante » → « 2 / 3 » ;
    alt de la première 'Studio meublé lumineux, photo 1 sur 3'
// vrai-prix.spec.ts
it('au mois, avec un agent') : entry {advance_months: 2, advance: 50000, deposit_months: 1, deposit: 25000, commission: 25000, total: 100000}
    → « Avance : 2 mois » '50\u202f000\u00a0FCFA', « Caution : 1 mois » '25\u202f000\u00a0FCFA', « Commission de l'agent » '25\u202f000\u00a0FCFA',
      « Total à l'entrée » '100\u202f000\u00a0FCFA'
it('propriétaire : pas de ligne de commission') : commission 0
it('à la nuit, avec des dates') : price_night 15000, price_week null, stay_deposit 10000, dates 2027-01-08 → 2027-01-11
    → « 3 nuits » '45\u202f000\u00a0FCFA', « Caution » '10\u202f000\u00a0FCFA', « À prévoir » '55\u202f000\u00a0FCFA',
      « C'est le propriétaire qui confirme si les dates sont libres. »
it('sans dates') : « Choisissez vos dates pour voir le total. »
it('dates à l\'envers') : « La date de départ doit suivre celle d'arrivée. », aucun total
// fiche.spec.ts (AnnoncesApi simulé ; maintenant fixé au 2027-01-08)
it('affiche la fiche') : published_at il y a 3 jours, publisher_info {kind: 'proprietaire', first_name: 'Nadine', initial: 'M', member_since: '2026-03-10'}
    → titre, « Publié il y a 3 jours », « Nadine M. », « Propriétaire », « Sur BailleurNet depuis 9 mois », libellés des équipements, repère
it('bascule mois et nuit quand l\'annonce a les deux prix')
it('404 : la page introuvable') : fiche lève ErreurApi 404 code 'introuvable' → « Cette page n'existe pas », init.status 404
it('API arrêtée : 503 et Réessayer, jamais 404') : ErreurApi statut 0 code 'delai' → message, init.status 503             // Review Focus 1
it('une vue par session, jamais sur le serveur') : navigateur → vue('BN-2317') une fois ; seconde création dans la même session → pas d'appel ;
    PLATFORM_ID 'server' → aucun appel
it('référence en minuscules et ancien slug') : ref 'bn-2317', slug 'ancien' → fiche('BN-2317') ;
    Seo.definir avec chemin '/annonce/BN-2317/studio-meuble-lumineux' et l'image la plus large
it('adresse donnée par l\'agent') : publisher 'agent' → « L'adresse exacte vous est donnée par l'agent »
it('sans position sur la carte : pas de mini-carte') : quartier.map null
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire la galerie, le vrai prix et la fiche**

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis :
```bash
npm run build
REF=$(curl -s 'http://127.0.0.1:8010/api/v1/annonces?par_page=1' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data[0].reference))")
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s -o /dev/null -w '%{http_code}\n' "http://127.0.0.1:4310/annonce/$REF"
curl -s "http://127.0.0.1:4310/annonce/$REF" | grep -o '<link rel="canonical"[^>]*>\|<meta property="og:image"[^>]*>'
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4310/annonce/BN-99999
kill $P
```
Puis `npm start` et ouvrir une fiche à 375 px et à 1280 px.
Expected: tests verts ; `200`, la canonical avec le slug et l'aperçu `og:image` ; `404` pour BN-99999 ; la fiche suit `fiche-annonce.html`, la barre « Contacter » reste en bas à 375 px.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Fiche : galerie, vrai prix, qui publie, quartier sur la carte et annonces similaires"
```

### Tâche 12 : Contacter et signaler

**Fichiers :**
- Créer : `src/app/commun/liens.ts`, `src/app/pages/contact/{contact.ts,contact.spec.ts}`, `src/app/pages/signalement/{signalement.ts,signalement.spec.ts}`
- Modifier : `src/app/pages/fiche/{fiche.ts,fiche.html,fiche.spec.ts}`

**Interfaces :**
- Consomme : `AnnoncesApi.contact`, `AnnoncesApi.signaler`, `ErreurApi`, `Fiche`, `Motif` (tâche 2) ; `messageWhatsapp`, `questionsContact`, `lienWhatsapp`, `validerTelephone`, `normaliserTelephone`, `telephoneLisible` (tâche 5) ; `bn-feuille` (tâche 9).
- Produit :
  - `Liens` (root), la seule pièce qui touche aux fenêtres, remplacée par un faux dans les tests : `ouvrirFenetre(): Window | null` (`window.open('', '_blank')`, puis `opener` mis à `null`) ; `aller(fenetre: Window | null, url: string): void` (`fenetre.location.href = url`, ou `location.href = url` si la fenêtre n'a pas pu s'ouvrir) ; `fermer(fenetre: Window | null): void` ; `appeler(e164: string): void` (`location.href = 'tel:' + e164`) ;
  - `bn-contact` : entrées `fiche: Fiche`, `periode: Periode`, `dates: {arrivee: string; depart: string} | null` ;
    - titre « Contacter {prénom} » ; champ « Votre message » (`textarea`, 1000 caractères au plus) rempli par `messageWhatsapp(...)` ;
    - « Ajouter une question » : un bouton à bascule (`aria-pressed`) par question de `questionsContact(periode)` ; tant que la personne n'a pas modifié le texte, le message est recalculé avec les questions cochées ; après une modification, cocher ajoute la question à la fin, et décocher la retire si elle s'y trouve telle quelle ;
    - « Ouvrir WhatsApp » (`i-chat`) : au clic, d'abord `liens.ouvrirFenetre()` (avant toute attente, sinon le navigateur bloque la fenêtre), puis `contact(ref, 'whatsapp')`, puis `liens.aller(fenetre, lienWhatsapp(phone, message))` ; en cas d'échec, `liens.fermer(fenetre)` et, sous le bouton, « Trop de demandes. Réessayez dans quelques minutes. » (429) ou « Le numéro n'a pas pu être obtenu. Vérifiez votre connexion, puis réessayez. » ;
    - « Appeler » (`i-phone`) : `contact(ref, 'appel')`, puis `liens.appeler(phone)`, et le numéro s'affiche en clair : « Numéro : +237 6 99 12 34 56 » (utile sur ordinateur) ;
  - `bn-signalement` : entrée `reference` ; titre « Signaler l'annonce » ;
    - « Que se passe-t-il ? » : six boutons radio, `frais_de_visite` « On m'a demandé de payer la visite », `deja_loue` « Le logement est déjà loué », `prix_faux` « Le prix n'est pas le bon », `photos_fausses` « Les photos ne correspondent pas », `arnaque` « Arnaque ou faux bailleur », `autre` « Autre » ;
    - « Commentaire (facultatif) », 1000 caractères au plus ; « Votre numéro (facultatif) », avec l'aide « Pour que notre équipe puisse vous rappeler. » et `validerTelephone(saisie, false)` ;
    - « Envoyer le signalement » : sans motif, « Choisissez un motif. » ; numéro refusé, son message ; dans les deux cas, aucun appel ; sinon `signaler(reference, {reason, comment?, phone?})`, le numéro normalisé en `+237…`, les champs vides omis ; puis « Merci. Notre équipe va regarder cette annonce. » et « Fermer » ; 429 : « Vous avez envoyé plusieurs signalements. Réessayez plus tard. » ; autre échec : « Le signalement n'a pas pu être envoyé. Vérifiez votre connexion, puis réessayez. » ;
  - sur la fiche, « Contacter » ouvre `bn-contact` dans une `bn-feuille` ; « Signaler l'annonce » ouvre `bn-signalement` dans une autre.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// contact.spec.ts (AnnoncesApi et Liens simulés ; fiche BN-2317 « Studio meublé lumineux », Bastos, Nadine, au mois)
it('message prérempli') : la zone de texte commence par 'Bonjour Nadine, je vous contacte depuis BailleurNet pour «\u00a0Studio meublé lumineux\u00a0» à Bastos (réf. BN-2317).'
it('une question cochée s\'ajoute, puis se retire') : clic sur « Le prix se discute-t-il ? » → le message finit par ' Le prix se discute-t-il\u00a0?',
    aria-pressed 'true' ; second clic → la question n'y est plus
it('après une modification du texte, la question va à la fin') : texte remplacé par 'Bonjour' ; clic → 'Bonjour Le prix se discute-t-il\u00a0?'
it('Ouvrir WhatsApp : fenêtre ouverte avant la réponse, puis lien') : ouvrirFenetre appelé avant que contact() ne réponde ;
    contact('BN-2317', 'whatsapp') ; phone '+237699123456' → aller(fenetre, 'https://wa.me/237699123456?text=' + encodeURIComponent(message))
it('échec : fenêtre refermée et message') : contact lève ErreurApi 429 → fermer(fenetre) ; « Trop de demandes. Réessayez dans quelques minutes. »
it('Appeler') : contact('BN-2317', 'appel') → appeler('+237699123456') ; texte « Numéro : +237 6 99 12 34 56 »
// signalement.spec.ts
it('envoie le motif, le commentaire et le numéro normalisé') : « On m'a demandé de payer la visite », 'Il voulait 5000', '6 99 12 34 56'
    → signaler('BN-2317', {reason: 'frais_de_visite', comment: 'Il voulait 5000', phone: '+237699123456'}) ; puis « Merci. Notre équipe va regarder cette annonce. »
it('numéro refusé : message, aucun envoi') : '69912345' → « Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56. » ; signaler non appelé  // Review Focus 2
it('motif obligatoire') : « Choisissez un motif. » ; signaler non appelé
it('sans commentaire ni numéro') : « Le logement est déjà loué » → signaler('BN-2317', {reason: 'deja_loue'})
// fiche.spec.ts (ajout)
it('Contacter et Signaler ouvrent leur panneau')
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire `Liens`, le panneau de contact et le signalement, et les brancher sur la fiche**

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm start`, ouvrir une fiche de démonstration et toucher « Ouvrir WhatsApp ».
Expected: tests verts ; un onglet s'ouvre sur `https://wa.me/237…?text=…` avec le message ; dans `baill-back`, `php artisan tinker --execute="echo DB::table('contacts')->count();"` a augmenté de 1 ; un signalement envoyé donne le message de remerciement.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Contacter par WhatsApp ou par appel, et signaler une annonce"
```

### Tâche 13 : Favoris, pages de quartier et pages simples

**Fichiers :**
- Créer : `src/app/pages/favoris/{favoris.ts,favoris.spec.ts}`, `src/app/pages/quartier/{quartier.ts,quartier.spec.ts}`, `src/app/pages/simples/{comment-ca-marche.ts,conditions.ts,confidentialite.ts,simples.spec.ts}`
- Modifier : `src/app/api/annonces.api.ts`, `src/app/app.routes.ts`, `src/app/app.routes.server.ts`

**Interfaces :**
- Consomme : `AnnoncesApi.lot`, `rechercher`, `ReferentielService`, `estIntrouvable`, `estIndisponible` (tâche 2) ; `Seo` (tâche 4) ; `prix`, `nombre` (tâche 5) ; `bn-carte-annonce`, `FavorisService` (tâche 6) ; `FILTRES_VIDES` (tâche 7) ; `bn-pagination` (tâche 9) ; `Introuvable` (tâche 1).
- Produit :
  - `AnnoncesApi.quartier(slug: string): Observable<Quartier>` (`GET /villes/yaounde/quartiers/{slug}`) ;
  - `Favoris` (`bn-favoris`), route `favoris`, rendue dans le navigateur :
    - titre « Mes favoris » ; `lot(favoris.refs())` ; chaque carte avec la période de son prix (`mois` s'il a un prix au mois, sinon `nuit`) ;
    - après une réponse, `favoris.synchroniser(références reçues)` ; s'il en part, `{n, plural, =1 {1 annonce n'est plus en ligne : elle a été retirée de vos favoris.} other {{n} annonces ne sont plus en ligne : elles ont été retirées de vos favoris.}}` ;
    - si l'appel échoue, la liste n'est jamais modifiée, et le message « Vos favoris ne peuvent pas s'afficher sans connexion. » s'affiche ;
    - sans favori : « Vous n'avez pas encore de favori. », « Touchez le cœur d'une annonce pour la retrouver ici. » et le lien « Voir les annonces » ;
    - `Seo.definir({titre: 'Mes favoris', chemin: '/favoris', indexer: false})` ;
  - `QuartierPage` (`bn-quartier`), route `yaounde/:quartier`, rendue côté serveur :
    - charge `quartier(slug)`, puis `rechercher({...FILTRES_VIDES, periode, quartier: [slug]}, page)` (paramètres `periode` et `page` de l'adresse) ;
    - `h1` « Logements à louer à {nom}, Yaoundé » ; le texte « Chambres, studios, appartements et meublés à louer à {nom}. », puis, pour un quartier de la carte, « {mois, plural, =0 {Aucune annonce au mois} =1 {1 annonce au mois} other {{mois} annonces au mois}} et {nuit, plural, =0 {aucune à la nuit} =1 {1 à la nuit} other {{nuit} à la nuit}} pour l'instant. » et, si la médiane existe, « Loyer médian : {prix} par mois. » ; pour un quartier rattaché, « Ce quartier est compté avec {parent} sur la carte. » avec un lien vers la page du parent ; enfin « Les annonces sont relues par notre équipe, et la visite est toujours gratuite. » ;
    - onglets « Au mois » et « À la nuit » avec les nombres de `meta.tabs` ; les cartes ; `bn-pagination` ; sans annonce, « Pas encore d'annonce au mois à {nom}. » (ou « à la nuit ») ;
    - le lien « Chercher à {nom} avec d'autres critères » vers `/recherche?periode={periode}&quartier={slug}` ; « Quartiers voisins » : liens vers `/yaounde/{slug}` (`neighbors`) ;
    - slug inconnu : `<bn-introuvable>` (404) ; API en échec : « Ce quartier ne peut pas s'afficher pour l'instant. Réessayez dans un moment. », « Réessayer », 503 sur le serveur ;
    - `Seo.definir({titre: 'Logements à louer à {nom}, Yaoundé', description: les deux premières phrases du texte, chemin: '/yaounde/{slug}'})`, page indexée ;
  - pages simples, rendues côté serveur et indexées, `h1` puis sections `h2` :
    - `/comment-ca-marche`, « Comment ça marche », six sections, dont « Signaler une annonce » porte `id="signaler"` :
      1. « Chercher » : « Décrivez ce que vous cherchez en une phrase, par exemple « chambre à Melen, moins de 40 000 par mois ». BailleurNet comprend le type de logement, le quartier, le prix et les dates, et vous montre les annonces qui correspondent. » ;
      2. « Le vrai prix » : « Chaque annonce montre ce que vous verserez vraiment : au mois, le loyer, l'avance, la caution et la commission de l'agent ; à la nuit, le total du séjour. » ;
      3. « Contacter » : « Le bouton « Contacter » ouvre WhatsApp avec un message déjà écrit, ou appelle le propriétaire ou l'agent. Aucun compte n'est demandé. » ;
      4. « La visite est toujours gratuite » : « Personne n'a le droit de vous faire payer une visite. Ne versez rien avant d'avoir visité le logement. » ;
      5. « Signaler une annonce » : « Sur la fiche, touchez « Signaler l'annonce » et choisissez ce qui ne va pas : visite payante, logement déjà loué, prix faux, photos qui ne correspondent pas, arnaque. Notre équipe regarde chaque signalement, ceux pour une visite payante en premier, et masque ou retire l'annonce si besoin. » ;
      6. « Publier une annonce » : « Propriétaire ou agent, publiez votre logement en cinq étapes depuis votre téléphone. Notre équipe relit chaque annonce avant sa mise en ligne. Tous les 14 jours, un SMS vous demande si le logement est toujours libre. » ;
    - `/conditions`, « Conditions d'utilisation », et `/confidentialite`, « Confidentialité » : chacune commence par l'encadré « Texte provisoire : la version définitive sera fournie par l'équipe. ». Conditions : les annonces sont relues avant leur mise en ligne ; il est interdit de demander de l'argent pour une visite ; un compte par numéro, vérifié par SMS ; l'équipe peut masquer ou retirer une annonce et bloquer un compte. Confidentialité : ce qui est gardé (numéro, prénom, nom, courriel facultatif ; annonces et photos, sans leur position GPS ; signalements ; phrases de recherche pendant 90 jours, sans adresse IP) ; ce qui reste sur le téléphone (favoris, dernières fiches consultées, brouillon d'annonce) ; un seul cookie, celui de la session, sans publicité ni mesure d'audience ; les numéros d'une annonce sont donnés au moment du contact et ne figurent pas dans les pages ; et la phrase « Sur Chrome, la dictée est traitée par un service de Google. ».

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// favoris.spec.ts
it('liste les favoris en ligne et retire les autres') : refs ['BN-1', 'BN-2', 'BN-3'], lot renvoie BN-1 et BN-3
    → 2 cartes ; refs() ['BN-1', 'BN-3'] ; « 1 annonce n'est plus en ligne : elle a été retirée de vos favoris. »
it('aucun favori : aucun appel') : refs [] → lot non appelé ; « Vous n'avez pas encore de favori. »
it('API arrêtée : la liste est gardée') : lot lève ErreurApi statut 0 → refs() inchangé ; « Vos favoris ne peuvent pas s'afficher sans connexion. »
// quartier.spec.ts
it('titre, texte et annonces du quartier') : Melen stats {mois: {count: 14, median: 38000}, nuit: {count: 2, median: null}}
    → h1 « Logements à louer à Melen, Yaoundé » ; texte avec « 14 annonces au mois et 2 à la nuit pour l'instant. » et '38\u202f000\u00a0FCFA' ;
      rechercher appelé avec quartier ['melen'], periode 'mois', page 1
it('quartier rattaché') : Obili, parent 'melen', stats null → « Ce quartier est compté avec Melen sur la carte. » et un lien '/yaounde/melen'
it('quartier inconnu : 404') : quartier lève ErreurApi 404 → « Cette page n'existe pas », init.status 404
it('API arrêtée : 503') : ErreurApi statut 0 → message, init.status 503
it('indexée, avec sa canonical') : Seo.definir appelé avec chemin '/yaounde/melen' et sans indexer: false
// simples.spec.ts
it('l\'ancre #signaler existe') : comment-ca-marche contient un élément id 'signaler'
it('la confidentialité parle de la dictée') : contient 'Sur Chrome, la dictée est traitée par un service de Google.'
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les trois sortes de pages et leurs routes**

`favoris` en `RenderMode.Client` ; `yaounde/:quartier`, `comment-ca-marche`, `conditions` et `confidentialite` en `RenderMode.Server`.

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis :
```bash
npm run build
PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs & P=$!; sleep 2
curl -s http://127.0.0.1:4310/yaounde/melen | grep -o 'Logements à louer à Melen, Yaoundé' | head -1
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4310/yaounde/nulle-part
curl -s http://127.0.0.1:4310/en/comment-ca-marche | grep -o 'id="signaler"'
kill $P
```
Expected: tests verts ; le titre du quartier rendu par le serveur ; `404` ; l'ancre présente en anglais aussi.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Favoris, pages de quartier et pages simples"
```

### Tâche 14 : Installation et hors connexion

**Fichiers :**
- Créer (par `ng add @angular/pwa`, puis adaptés) : `public/manifest.webmanifest`, `ngsw-config.json`
- Créer : `scripts/{icone.svg,icones.mjs}`, `public/icons/{icon-48.png,icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}`, `src/app/commun/{hors-ligne.service.ts,hors-ligne.service.spec.ts,installation.service.ts,installation.service.spec.ts}`, `src/app/ui/hors-ligne/{hors-ligne.ts,hors-ligne.spec.ts}`, `src/app/ui/carte-installer/{carte-installer.ts,carte-installer.spec.ts}`
- Modifier : `public/favicon.ico`, `src/index.html`, `src/app/app.config.ts`, `src/app/{app.ts,app.html}`, `src/app/pages/accueil/{accueil.ts,accueil.html,accueil.spec.ts}`, `src/app/pages/fiche/{fiche.ts,fiche.html,fiche.spec.ts}`, `package.json`

**Interfaces :**
- Consomme : `Stockage`, `Fiche`, `estIndisponible` (tâche 2) ; `EcranService` (tâche 10) ; la fiche (tâche 11) et l'accueil (tâche 8).
- Produit :
  - `manifest.webmanifest` : `name` et `short_name` « BailleurNet », `start_url` et `scope` `"./"` (le dossier `public/` est copié dans chaque langue : `/` et `/en/`), `display: "standalone"`, `background_color: "#F4F7F4"`, `theme_color: "#177245"`, icônes 192 et 512, et la 512 `purpose: "maskable"` ;
  - icônes : `scripts/icone.svg` reprend la marque des maquettes (carré vert `#177245` aux coins arrondis, clé `i-key` blanche, pastille jaune `#F4C20D` cerclée de blanc en haut à droite ; pour la version masquable, la marque tient dans les 80 % du centre) ; `scripts/icones.mjs` en fait des PNG avec le Chromium de Playwright (48, 192, 512, masquable 512, `apple-touch-icon` 180), et copie la 48 en `public/favicon.ico` (les navigateurs lisent un PNG sous ce nom) ; `index.html` gagne `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">` ;
  - `ngsw-config.json` : `index: "/index.csr.html"`, `navigationRequestStrategy: "freshness"` (le réseau d'abord, la coquille en cache sans réseau) ; groupe `app` en `prefetch` (`/index.csr.html`, `/manifest.webmanifest`, `/*.css`, `/*.js`, `/fonts/*.woff2`, `/favicon.ico`) ; groupe `assets` en `lazy` (`/icons/**`) ; pas de `dataGroups` : les réponses de l'API ne sont pas mises en cache par le service worker ;
  - `HorsLigneService` (root) : `garder(fiche: Fiche): void` (les 10 dernières dans `bn.hors-ligne`, la plus récente d'abord, sans doublon ; si le quota est plein, la plus ancienne part et l'écriture recommence, jusqu'à ce qu'elle passe) ; `lire(ref: string): Fiche | null` ; `liste(): Fiche[]` ;
  - `bn-hors-ligne` (dans `App`) : à l'événement `offline`, une bande `role="status"` « Vous êtes hors connexion. Les annonces que vous avez déjà ouvertes restent consultables. », retirée à l'événement `online` ; rien sur le serveur ;
  - la fiche appelle `garder(fiche)` à chaque chargement réussi dans le navigateur ; si le chargement échoue (`estIndisponible`) et qu'une copie existe, elle l'affiche avec « Vous êtes hors connexion : voici l'annonce telle que vous l'avez vue. Pour contacter, il faut une connexion. » ;
  - l'accueil, dans le navigateur, quand ses deux rangées échouent : la section « Dernières annonces consultées » avec les cartes de `liste()` ;
  - `InstallationService` (root) : `invite: Signal<boolean>` (l'événement `beforeinstallprompt` est gardé après `preventDefault()`), `installer(): Promise<'accepted' | 'dismissed' | null>`, `estIos: boolean` (iPhone ou iPad), `estInstallee: boolean` (`matchMedia('(display-mode: standalone)')` ou `navigator.standalone`), `masquee: Signal<boolean>` (vrai pendant 30 jours après `masquer()`, date gardée dans `bn.installer`), `masquer(): void` ;
  - `bn-carte-installer`, sur l'accueil, sous 900 px seulement, si l'app n'est pas installée ni la carte masquée, et s'il y a une invite (Android) ou un iPhone : titre « Installer BailleurNet » ; Android : « Ajoutez BailleurNet à votre écran d'accueil : il s'ouvre comme une application, même avec une connexion faible. » et le bouton « Installer » ; iPhone : « Touchez le bouton Partager (icône `i-share`), puis « Sur l'écran d'accueil ». » ; un bouton « Masquer » (`i-close`) cache la carte 30 jours.

- [ ] **Étape 1 : ajouter le service worker et Playwright**

```bash
npx ng add @angular/pwa@22.3.2 --skip-confirmation
npm i -D -E @playwright/test@1.66.1 && npx playwright install chromium
```
Expected: `angular.json` contient `"serviceWorker": "ngsw-config.json"` ; `app.config.ts` contient `provideServiceWorker('ngsw-worker.js', {enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000'})`.

- [ ] **Étape 2 : écrire les tests qui échouent**

```ts
// hors-ligne.service.spec.ts
it('les 10 dernières, la plus récente d\'abord, sans doublon') : garder A, B, A, puis 10 autres → 10 fiches, la dernière gardée en tête, une seule A au plus
it('quota plein : les plus anciennes partent') : Stockage.ecrire renvoie false au-delà de 3 fiches → 3 fiches gardées, les plus récentes
it('lire') : lire('BN-2317') → la fiche ; lire('BN-0000') → null
// hors-ligne.spec.ts
it('bande à la perte de connexion') : événement offline → texte « Vous êtes hors connexion. » ; online → plus rien
// installation.service.spec.ts
it('garde l\'invite d\'Android') : événement beforeinstallprompt simulé (prompt(), userChoice {outcome: 'accepted'}) → invite() true ; installer() → 'accepted'
it('masquée 30 jours') : masquer() au jour J → masquee() vraie à J+29, fausse à J+31
// carte-installer.spec.ts
it('Android : bouton Installer') ; it('iPhone : explication') ; it('déjà installée : rien') ; it('écran large : rien')
// fiche.spec.ts (ajout)
it('hors connexion : la fiche gardée') : fiche lève ErreurApi statut 0 dans le navigateur, HorsLigneService.lire renvoie la fiche
    → titre affiché et « Vous êtes hors connexion : voici l'annonce telle que vous l'avez vue. … »
// accueil.spec.ts (ajout)
it('hors connexion : dernières annonces consultées') : les deux rangées échouent, liste() → 2 fiches → section et 2 cartes
```

- [ ] **Étape 3 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 4 : écrire les icônes, le manifeste, la configuration du service worker et les trois services**

Run: `node scripts/icones.mjs`
Expected: les cinq PNG sous `public/icons/` et le nouveau `public/favicon.ico`.

- [ ] **Étape 5 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm run build`, puis `grep -c freshness dist/bailleurnet/browser/ngsw.json dist/bailleurnet/browser/en/ngsw.json`. Lancer `PORT=4310 API_URL_INTERNE=http://127.0.0.1:8010 node dist/bailleurnet/server/server.mjs` en arrière-plan, ouvrir `http://127.0.0.1:4310/` puis une fiche dans le navigateur intégré, attendre 30 secondes, arrêter ce serveur par son numéro de processus, puis recharger la fiche.
Expected: tests verts ; `1` pour chaque fichier ; serveur arrêté, la coquille s'ouvre depuis le cache et la fiche gardée s'affiche avec le message hors connexion ; le manifeste est lu sans erreur (outils de développement, onglet Application).

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Installable : manifeste, icônes, service worker, fiches consultées hors connexion"
```

### Tâche 15 : Connexion par code, session, gardes et profil

**Fichiers :**
- Créer : `src/app/commun/{session.service.ts,session.service.spec.ts,gardes.ts,gardes.spec.ts}`, `src/app/ui/code-sms/{code-sms.ts,code-sms.spec.ts}`, `src/app/pages/connexion/{connexion.ts,connexion.spec.ts}`, `src/app/pages/compte/{compte.ts,compte.spec.ts}`
- Modifier : `src/app/ui/en-tete/en-tete.ts` (et un `en-tete.spec.ts`), `src/app/app.ts`, `src/app/app.routes.ts`, `src/app/app.routes.server.ts`

**Interfaces :**
- Consomme : `AuthApi`, `Stockage`, `ErreurApi`, `User`, `AIDE_WHATSAPP` (tâches 1 et 2) ; `MessagesService` (tâche 3) ; `Seo` (tâche 4) ; `normaliserTelephone`, `validerTelephone`, `masquerTelephone`, `telephoneLisible` (tâche 5).
- Produit :
  - `SessionService` (root) :
    - `utilisateur: Signal<User | null>` ; `estEquipe: Signal<boolean>` (rôle `admin` ou `super_admin`) ; `estSuperAdmin: Signal<boolean>` ;
    - `verifierSession(): Promise<User | null>` : dans le navigateur seulement, et une seule fois (la promesse en cours est réutilisée) ; sans `bn.session` à `1`, renvoie `null` sans appel ; sinon `moi()` ; un 401 efface `bn.session` ; un autre échec renvoie `null` et garde `bn.session` ;
    - `connecte(u: User): void` (écrit `bn.session` à `1`) ; `deconnecter(): Promise<void>` (`deconnexion()`, erreur ignorée, puis efface l'utilisateur et `bn.session`, et revient à `/`) ;
    - `App` appelle `verifierSession()` après le premier rendu (`afterNextRender`) ;
  - `bn-code-sms` : entrée `telephone: string | null` (pré-remplit le champ) ; sortie `connecte: User` ; trois étapes :
    1. « Numéro de téléphone », préfixe « +237 », exemple « 6 99 12 34 56 », aide « Nous vous envoyons un code par SMS. », bouton « Recevoir le code » ; `validerTelephone(saisie, true)` avant tout appel ; puis `demanderCode(numéro normalisé, LOCALE_ID)` ;
    2. « Vérifiez votre numéro » : « Entrez le code reçu par SMS au {masquerTelephone}. Il est valable 10 minutes. » ; un seul champ « Code à 6 chiffres » (`inputmode="numeric"`, `autocomplete="one-time-code"`, 6 chiffres, affiché en six cases par le CSS) ; la vérification part seule au 6e chiffre : `verifier({phone, code, locale})` ; « Renvoyer le code dans 0:42 » décompte depuis `resend_in`, puis devient le bouton « Renvoyer le code » ; lien « Changer de numéro » ;
    3. après un 422 `noms_requis` (le code n'est pas consommé) : « Bienvenue sur BailleurNet », « C'est votre première connexion : indiquez votre nom. », « Prénom » et « Nom » (requis, 60 caractères au plus), « Continuer », qui renvoie `verifier` avec le même code et les noms ;
    - messages : `code_invalide` « Code incorrect. » suivi de `{n, plural, =1 {Il vous reste 1 essai.} other {Il vous reste {n} essais.}}` ; `code_expire` « Ce code a expiré. Demandez-en un nouveau. » ; `trop_d_essais` « Trop d'essais avec ce code. Demandez-en un nouveau. » ; `trop_tot` « Attendez {retry_after} secondes avant de redemander un code. » ; `trop_de_codes` « Trop de codes demandés pour ce numéro aujourd'hui. Réessayez demain. » ; `trop_de_demandes` « Trop d'essais. Réessayez dans une minute. » ; `compte_bloque` « Ce compte est bloqué. », avec le lien « Aide sur WhatsApp » si le réglage existe ; sans réseau, « Vérifiez votre connexion, puis réessayez. » ;
    - après le succès : `session.connecte(user)`, puis `connecte` est émis ;
  - `Connexion` (`bn-connexion`), route `connexion` : titre « Se connecter » et `bn-code-sms` ; après la connexion, va vers le paramètre `retour` s'il commence par `/` sans être suivi d'un autre `/` ni d'un `\`, sinon vers `/compte` ;
  - `gardes.ts` : `connecteGuard: CanActivateFn` (attend `verifierSession()` ; sans utilisateur, `UrlTree` vers `/connexion?retour={adresse demandée}`) ; `equipeGuard` (en plus, rôle de l'équipe, sinon `UrlTree` vers `/`) ; `superAdminGuard` (rôle `super_admin`, sinon vers `/equipe`) ;
  - `Compte` (`bn-compte`), route `compte` sous `connecteGuard` : « Bonjour {prénom} » ; liens « Mes annonces » (`/compte/annonces`), « Publier une annonce » et, pour l'équipe, « Espace équipe » (`/equipe`) ; « Numéro : {telephoneLisible} » ; formulaire « Mon profil » (Signal Forms) : « Prénom », « Nom » (requis), « Courriel (facultatif) » (format courriel), « Langue des SMS » (Français, English) → `modifierMoi(...)`, puis le message « Profil enregistré. » ; un 422 met ses messages sous les champs ; bouton « Se déconnecter » ;
  - `bn-en-tete` : connecté, « Se connecter » laisse la place au prénom (icône `i-user`), lien vers `/compte` ;
  - routes `connexion` et `compte` en `RenderMode.Client`, `Seo` en `indexer: false`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// session.service.spec.ts
it('sans bn.session : aucun appel') ; it('avec bn.session : /moi, et l\'utilisateur') ; it('401 : bn.session effacé')
it('un seul appel pour deux vérifications simultanées') ; it('déconnexion : retour à l\'accueil')
// code-sms.spec.ts (AuthApi simulé, vi.useFakeTimers)
it('numéro tapé avec des espaces : envoyé normalisé') : '6 99 12 34 56' → demanderCode('+237699123456', 'fr')                 // Review Focus 2
it('fixe ou numéro trop court : message, aucun appel') : '222 23 45 67' → « Il faut un numéro de mobile (il commence par 6). » ;
    '69912345' → « Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56. » ; demanderCode non appelé                       // Review Focus 2
it('texte de vérification et compte à rebours') : réponse {expires_in: 600, resend_in: 60}
    → « Entrez le code reçu par SMS au 6•• •• •• 56. Il est valable 10 minutes. » ; « Renvoyer le code dans 1:00 » ;
      après 18 s → « Renvoyer le code dans 0:42 » ; après 60 s → bouton « Renvoyer le code »
it('le 6e chiffre lance la vérification') : saisie '123456' → verifier({phone: '+237699123456', code: '123456', locale: 'fr'})
it('code faux : essais restants') : 422 {code: 'code_invalide', attempts_left: 4} → « Code incorrect. Il vous reste 4 essais. »
it('nouveau compte : les noms, puis le même code') : 422 'noms_requis' → champs « Prénom » et « Nom » ; 'Brice', 'Talla'
    → verifier({phone: '+237699123456', code: '123456', first_name: 'Brice', last_name: 'Talla', locale: 'fr'}) ; connecte émis
it('trop tôt') : 429 {code: 'trop_tot', retry_after: 30} → « Attendez 30 secondes avant de redemander un code. »
// connexion.spec.ts
it('retour vers la page demandée') : retour '/publier' → navigateByUrl('/publier')
it('jamais vers un autre site') : retour '//pirate.example', '/\\pirate.example' ou 'https://pirate.example' → navigateByUrl('/compte')
// gardes.spec.ts
it('sans session : vers la connexion') : '/compte/annonces' → UrlTree '/connexion?retour=%2Fcompte%2Fannonces'
it('équipe seulement') : rôle 'annonceur' → UrlTree '/' ; 'admin' → true ; superAdminGuard avec 'admin' → UrlTree '/equipe'
// compte.spec.ts
it('enregistre le profil') : modifierMoi({first_name: 'Brice', last_name: 'Talla', email: null, locale: 'fr'}) → « Profil enregistré. »
it('Espace équipe pour l\'équipe seulement') ; it('Se déconnecter')
// en-tete.spec.ts
it('le prénom quand on est connecté') : utilisateur Brice → lien « Brice » vers '/compte', plus de « Se connecter »
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire la session, la feuille du code, les gardes, la connexion et le compte**

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm start` ; ouvrir `http://127.0.0.1:4200/compte`, saisir un numéro de mobile de test, lire le code dans `../baill-back/storage/logs/laravel.log` (ligne `SMS à +237… : …`), le saisir, donner un prénom et un nom.
Expected: tests verts ; `/compte` renvoie vers `/connexion?retour=%2Fcompte`, puis revient à « Bonjour {prénom} » ; après rechargement, on reste connecté ; l'en-tête montre le prénom ; « Se déconnecter » ramène à l'accueil.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Connexion par code SMS, session, gardes et profil"
```

### Tâche 16 : Photos : réduction sur le téléphone et file d'envoi

**Fichiers :**
- Créer : `src/app/pages/publier/{reduire.ts,file-photos.ts,file-photos.spec.ts}`
- Modifier : `src/app/regles/{images.ts,images.spec.ts}`

**Interfaces :**
- Consomme : `PhotosApi.envoyer`, `PhotosApi.lire`, `Photo`, `ErreurApi`, `estIntrouvable` (tâche 2).
- Produit :
  - `dimensionsCibles(largeur: number, hauteur: number, max = 1600): {largeur: number; hauteur: number} | null` (`images.ts`) : `null` sous 400 px de large ; sinon la largeur ramenée à `max` au plus, proportions gardées, hauteur arrondie ;
  - `reduirePhoto(fichier: File): Promise<Blob>` (`reduire.ts`) : `createImageBitmap(fichier, {imageOrientation: 'from-image'})`, puis `dimensionsCibles`, puis dessin sur un `OffscreenCanvas` (ou un `<canvas>`) et JPEG de qualité 0,85. Le nouvel encodage retire les métadonnées EXIF, position GPS comprise. Lève `ErreurPhoto` : `format` (image illisible, par exemple un HEIC que le navigateur ne lit pas) ou `petite` ;
  - jeton `REDUIRE_PHOTO: InjectionToken<(f: File) => Promise<Blob>>`, `reduirePhoto` par défaut ;
  - `FilePhotos`, service fourni par la page qui l'utilise (pas `root`) :
    - `interface ElementPhoto {id: string; apercu: string; etat: 'reduction' | 'envoi' | 'traitement' | 'prete' | 'echec' | 'disparue'; pourcentage: number; photo: Photo | null; erreur: string | null; reessayable: boolean}` ;
    - `elements: Signal<ElementPhoto[]>` ; `tokens: Signal<string[]>` (éléments en `traitement` ou `prete`, dans l'ordre : le premier est la couverture) ; `pretesAEnvoyer: Signal<boolean>` (au moins une photo, et toutes en `traitement` ou `prete`) ; `enCours: Signal<number>` (en `reduction` ou `envoi`) ; `enErreur: Signal<boolean>` ; `erreurFile: Signal<string | null>` ;
    - `ajouter(fichiers: File[]): void` : au-delà de 12 photos, les suivantes sont ignorées et `erreurFile` vaut « 12 photos au maximum. » ; une réduction à la fois, deux envois à la fois au plus ; aperçu par `URL.createObjectURL` du JPEG réduit ;
    - photo reçue : statut `en_cours` → `traitement`, `prete` → `prete`, `echec` → `echec` avec « Cette photo n'a pas pu être traitée. Retirez-la ou choisissez-en une autre. » ;
    - erreurs : `format` « Ce format de photo n'est pas pris en charge. Choisissez une photo JPEG ou PNG. » ; `petite` « Cette photo est trop petite : il faut au moins 400 pixels de large. » ; 422 de l'API : son premier message ; 429 « Trop de photos envoyées. Réessayez dans un moment. » ; réseau « Envoi interrompu. Touchez pour réessayer. » ;
    - `reessayer(id)` (renvoie le JPEG gardé en mémoire ; `reessayable` est faux après un rechargement), `retirer(id)` (annule l'envoi en cours en se désabonnant, libère l'aperçu), `mettreEnPremier(id)`, `deplacer(id, index)` ;
    - `restaurer(photos: Photo[], depuis: number)` : recrée les éléments d'un brouillon (aperçu : la plus petite taille de `sizes`) ; relit par `lire(token)` chaque photo qui n'est pas `prete`, et toutes si `depuis` remonte à plus de 24 heures ; un 404 donne `disparue` avec « Cette photo n'est plus sur nos serveurs. Ajoutez-la de nouveau. » ;
    - `marquerDisparues(tokens: string[])` (après un 422 `photos_introuvables`) ; `photos(): Photo[]` (pour le brouillon) ; à la destruction, tout est annulé et les aperçus libérés.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// images.spec.ts (ajouts)
dimensionsCibles(4000, 3000) → {largeur: 1600, hauteur: 1200} ; dimensionsCibles(1200, 900) → {largeur: 1200, hauteur: 900}
dimensionsCibles(3024, 4032) → {largeur: 1600, hauteur: 2133} ; dimensionsCibles(399, 300) → null
// file-photos.spec.ts (PhotosApi simulé par des Subject ; REDUIRE_PHOTO renvoie un Blob ; URL.createObjectURL simulé)
it('deux envois à la fois') : 3 fichiers → 2 appels à envoyer ; le premier finit → le 3e part
it('progression, puis prête') : {etat: 'progression', pourcentage: 40} → pourcentage 40 ; {etat: 'fin', photo: {status: 'prete'}} → 'prete', tokens() [token]
it('coupure réseau : réessayer') : envoyer lève ErreurApi statut 0 → 'echec', « Envoi interrompu. Touchez pour réessayer. » ;            // Review Focus 4
    reessayer(id) → envoyer rappelé avec le même Blob
it('retirer pendant l\'envoi annule l\'envoi') : retirer(id) → le Subject n'a plus d'abonné ; l'aperçu est libéré
it('12 au plus') : 10 photos puis 4 → 12 éléments, « 12 photos au maximum. »
it('photo refusée par le navigateur') : REDUIRE_PHOTO lève ErreurPhoto('petite') → 'echec', « Cette photo est trop petite : il faut au moins 400 pixels de large. »
it('brouillon de plus de 24 heures : chaque photo est relue') : restaurer([p1, p2] prêtes, maintenant − 25 h) → lire(p1), lire(p2) ;            // Review Focus 4
    p2 en 404 → 'disparue', « Cette photo n'est plus sur nos serveurs. Ajoutez-la de nouveau. » ; pretesAEnvoyer() faux
it('brouillon récent : seules les photos pas prêtes sont relues') : restaurer([p1 prête, p2 en_cours], maintenant − 1 h) → lire(p2) seulement
it('pretesAEnvoyer') : faux pendant un envoi ou avec une photo en échec ; vrai quand toutes sont en traitement ou prêtes
it('la première est la couverture') : mettreEnPremier(id3) → tokens() commence par le jeton de la 3e
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire `dimensionsCibles`, `reduirePhoto` et `FilePhotos`**

- [ ] **Étape 4 : vérifier**

Run: `npm test`
Expected: tests verts. La réduction dans un vrai navigateur est vérifiée par le parcours de publication (tâche 21).

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Photos : réduction sur le téléphone et file d'envoi reprise après coupure"
```

### Tâche 17 : Publier en cinq étapes

**Fichiers :**
- Créer : `src/app/regles/{annonce-form.ts,annonce-form.spec.ts}`, `src/app/pages/publier/{brouillon.ts,brouillon.spec.ts,publier.ts,publier.html,publier.css,publier.spec.ts,etape-logement.ts,etape-photos.ts,etape-prix.ts,etape-details.ts,etape-contact.ts}`
- Modifier : `src/app/app.routes.ts` et `src/app/app.routes.server.ts` (`publier`, en `RenderMode.Client`)

**Interfaces :**
- Consomme : `BailleurApi.creer`, `ReferentielService`, `Stockage`, `ErreurApi`, `ChampsAnnonce`, `Carte` (tâche 2) ; `Seo` (tâche 4) ; `calculerEntree`, `validerTelephone`, `normaliserTelephone`, `telephoneLisible` (tâche 5) ; `bn-carte-annonce` (tâche 6) ; `bn-feuille` (tâche 9) ; `SessionService`, `bn-code-sms` (tâche 15) ; `FilePhotos` (tâche 16).
- Produit :
  - `annonce-form.ts` :
    - `interface ModeleAnnonce {publisher: Publieur | null; furnished: boolean | null; location: 'mois' | 'nuit' | 'les_deux' | null; type: TypeLogement | null; quartier: string | null; landmark: string; price_month: number | null; advance_months: number | null; deposit_months: number | null; agent_commission: number | null; price_night: number | null; price_week: number | null; stay_deposit: number | null; equipments: string[]; title: string; description: string; whatsapp_phone: string; call_phone: string; consent: boolean}` ; `MODELE_VIDE` ; `location` n'existe que dans le front : un logement non meublé se loue au mois ;
    - `schemaAnnonce` (Signal Forms), mêmes règles que la tâche 9 du back, avec ces messages : publisher « Dites si vous êtes le propriétaire ou un agent. » ; furnished « Dites si le logement est meublé. » ; location (meublé) « Choisissez comment vous le louez. » ; type « Choisissez le type de logement. » ; quartier « Choisissez le quartier dans la liste. » ; landmark « 120 caractères au plus. » ; price_month, requis avec le mois, « Indiquez le loyer par mois. », hors de 5 000 à 5 000 000 « Le loyer doit être entre 5 000 et 5 000 000 FCFA. » ; advance_months « Indiquez l'avance en mois (0 s'il n'y en a pas). », de 0 à 24 ; deposit_months « Indiquez la caution en mois (0 s'il n'y en a pas). », de 0 à 12 ; agent_commission, pour un agent au mois, « Indiquez votre commission (0 s'il n'y en a pas). », 5 000 000 au plus, masqué pour un propriétaire ; price_night, requis avec la nuit, « Indiquez le prix par nuit. », hors de 2 000 à 500 000 « Le prix par nuit doit être entre 2 000 et 500 000 FCFA. » ; price_week « Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits. » ; stay_deposit « 1 000 000 FCFA au plus. » ; title « Le titre doit faire entre 5 et 90 caractères. » ; description « La description doit faire entre 20 et 3 000 caractères. » ; whatsapp_phone « Indiquez votre numéro WhatsApp. », puis `validerTelephone(v, true)` ; call_phone `validerTelephone(v, false)` ; consent « Vous devez accepter que vos numéros soient donnés. » ;
    - `CHAMPS_ETAPES: Record<1 | 2 | 3 | 4 | 5, string[]>` : 1 `publisher`, `furnished`, `location`, `type`, `quartier`, `landmark` ; 2 `photos` ; 3 les prix ; 4 `equipments`, `title`, `description` ; 5 `whatsapp_phone`, `call_phone`, `consent` ; `etapeDe(champ: string): 1 | 2 | 3 | 4 | 5` (un champ inconnu donne 5) ;
    - `champsDepuisModele(m: ModeleAnnonce, tokens: string[]): ChampsAnnonce & {consent: true}` : nombres ; sans `agent_commission` pour un propriétaire ; sans les champs de la nuit au mois, ni ceux du mois à la nuit ; numéros normalisés en `+237…` ; champs facultatifs vides omis ;
    - `titrePropose(type: TypeLogement | null, meuble: boolean | null, nomQuartier: string | null): string` (texte en `$localize`) : « Studio meublé à Bastos », « Chambre à Melen » ; en anglais « Furnished studio in Bastos », « Room in Melen » ; chaîne vide s'il manque le type ou le quartier ;
    - `carteApercu(m: ModeleAnnonce, nomQuartier: string, photo: PhotoCarte | null): Carte` : la carte telle que les visiteurs la verront (`entry_total` et `commission` par `calculerEntree`) ;
  - `BrouillonService` (`brouillon.ts`, root) : `interface Brouillon {version: 1; enregistre: number; etape: 1 | 2 | 3 | 4 | 5; modele: ModeleAnnonce; photos: Photo[]}` ; `lire(): Brouillon | null` (`bn.brouillon` ; autre version ou JSON abîmé → `null`) ; `ecrire(b: Brouillon): void` ; `effacer(): void` ;
  - composants d'étape, réutilisés à la tâche 18, chacun avec l'entrée `champs: FieldTree<ModeleAnnonce>` (et `photos: FilePhotos` pour la 2e) :
    - `bn-etape-logement` « Le logement » : « Vous êtes » (Le propriétaire, Un agent) ; « Le logement est-il meublé ? » (Oui, meublé ; Non) ; si meublé, « Vous le louez » (À la nuit, Au mois, Les deux) ; « Type de logement » ; « Quartier » : champ « Chercher un quartier » (sans tenir compte des accents) et liste des quartiers du référentiel (`role="listbox"`, flèches et Entrée) ; « Repère (facultatif) », exemple « Ex. : à 5 minutes à pied de Polytechnique » ;
    - `bn-etape-photos` « Les photos » : `<input type="file" accept="image/*" multiple>` derrière le bouton « Ajouter des photos » (`i-camera`) ; vignettes avec leur état (pourcentage, « En échec », « Réessayer », « Retirer »), « Couverture » sur la première et « Mettre en premier » sur les autres ; aide « 1 photo au minimum, 12 au maximum. La première sert de couverture. » ; on peut passer à l'étape suivante pendant les envois ;
    - `bn-etape-prix` « Le prix » : au mois, « Loyer par mois (FCFA) », « Avance (en mois) », « Caution (en mois) », et « Votre commission (FCFA) » pour un agent ; à la nuit, « Prix par nuit (FCFA) », « Prix à la semaine (facultatif) » avec l'aide « Pour 7 nuits. », « Caution du séjour (facultatif) » ; en direct, « Les visiteurs verront : 25 000 FCFA par mois, et 100 000 FCFA à verser à l'entrée. » et « Les visiteurs verront : 15 000 FCFA par nuit. » ;
    - `bn-etape-details` « Les détails » : « Équipements » (cases à cocher, `chargerEquipements()`) ; « Titre », pré-rempli par `titrePropose`, qui suit le type, le meublé et le quartier tant qu'il est égal à la dernière proposition ; « Description », exemple « Décrivez le logement : pièces, état, eau, électricité, accès… », compteur « {n} / 3000 » ;
    - `bn-etape-contact` « Contact et envoi » : « Numéro WhatsApp » (préfixe « +237 ») et « Numéro pour les appels (facultatif) », pré-remplis par le numéro du compte s'il y a une session ; case « J'accepte que ces numéros soient donnés aux personnes qui veulent me contacter pour cette annonce. » ; « Aperçu » : `bn-carte-annonce` avec `carteApercu(...)` ; « Notre équipe relit chaque annonce avant sa mise en ligne. Vous recevrez un SMS. » ;
  - `Publier` (`bn-publier`), route `publier`, sans garde : on remplit avant d'avoir un compte ;
    - en tête, « Étape 2 sur 5 », le titre de l'étape et une barre de progression ; boutons « Retour » et « Continuer » ; « Continuer » marque les champs de l'étape comme touchés, reste sur place et place le focus sur le premier champ en erreur s'il y en a un ; à l'étape 2, il faut au moins une photo ajoutée (« Ajoutez au moins une photo. ») ;
    - brouillon : à chaque changement du modèle, des photos ou de l'étape, `ecrire` après 500 ms sans changement ; à l'ouverture, s'il existe : modèle et étape repris, `photos.restaurer(brouillon.photos, brouillon.enregistre)`, message « Votre brouillon a été retrouvé. » et bouton « Recommencer » (efface tout) ; une photo encore en réduction ou en envoi au moment du rechargement n'est pas gardée ;
    - « Envoyer l'annonce » (dernière étape, formulaire valide) :
      1. si `photos.enErreur()` : « Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la. » avec le lien « Revoir les photos » (étape 2), et rien ne part ;
      2. si `photos.enCours()` dépasse 0 : le bouton devient « Envoi des photos… ({prêtes} sur {total}) », désactivé, et l'envoi part tout seul dès que `pretesAEnvoyer()` devient vrai ;
      3. sans session : la feuille « Vérifiez votre numéro » s'ouvre avec `bn-code-sms`, numéro WhatsApp pré-rempli ; à `connecte`, l'envoi part ;
      4. `champs = champsDepuisModele(modele, photos.tokens())`, gardés tels quels jusqu'à la fin de l'envoi, puis `creer(champs)` ;
      5. 201 : `brouillon.effacer()`, puis `/compte/annonces?envoyee={reference}` ;
      6. 401 (session expirée) : la feuille du code s'ouvre ; à `connecte`, `creer` repart avec les mêmes `champs` ;
      7. 422 avec des champs : chaque message va sous son champ (erreurs `server` de Signal Forms), et la page passe à l'étape du premier champ en erreur (`etapeDe`) ; 422 `photos_introuvables` : `photos.marquerDisparues(donnees.tokens)` et retour à l'étape 2 ;
      8. sans réseau : « L'annonce n'a pas pu être envoyée. Vérifiez votre connexion : rien n'est perdu, réessayez. » ;
    - `Seo.definir({titre: 'Publier une annonce', chemin: '/publier', indexer: false})`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// annonce-form.spec.ts
it('meublé à la nuit, propriétaire') : champsDepuisModele(…, ['t1', 't2']) → price_night, price_week, stay_deposit, photos ['t1', 't2'] ;
    ni price_month, ni advance_months, ni agent_commission ; whatsapp_phone '+237699123456' pour la saisie '6 99 12 34 56'
it('agent au mois') : agent_commission présent ; aucun champ de la nuit
it('titre proposé') : titrePropose('studio', true, 'Bastos') → 'Studio meublé à Bastos' ; titrePropose('chambre', false, 'Melen') → 'Chambre à Melen' ;
    titrePropose(null, true, 'Bastos') → ''
it('étape d\'un champ') : etapeDe('price_week') → 3 ; etapeDe('photos') → 2 ; etapeDe('whatsapp_phone') → 5 ; etapeDe('inconnu') → 5
it('règles') : price_night 15000 et price_week 200000 → « Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits. » ;
    price_month 4000 → « Le loyer doit être entre 5 000 et 5 000 000 FCFA. » ;
    whatsapp_phone '222 23 45 67' → « Il faut un numéro de mobile (il commence par 6). »                                        // Review Focus 2
// brouillon.spec.ts
it('relit le brouillon') ; it('autre version : ignoré') ; it('stockage plein : pas d\'exception')
// publier.spec.ts (BailleurApi, SessionService, FilePhotos, ReferentielService simulés ; vi.useFakeTimers)
it('reste sur l\'étape avec un champ manquant') : étape 1 sans type → « Choisissez le type de logement. », toujours « Étape 1 sur 5 »
it('non meublé : pas de prix à la nuit') : furnished false → pas de champ « Prix par nuit » à l'étape 3
it('le titre suit le type et le quartier tant qu\'il n\'est pas modifié')
it('le total se calcule en direct') : agent, 25000, 2, 1, commission 25000 → « Les visiteurs verront : 25 000 FCFA par mois, et 100 000 FCFA à verser à l'entrée. »
it('l\'envoi attend les photos') : enCours() 1 → bouton « Envoi des photos… (1 sur 2) » désactivé, creer non appelé ;                        // Review Focus 4
    pretesAEnvoyer() devient vrai → creer appelé
it('photo en échec : rien ne part') : enErreur() vrai → « Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la. », creer non appelé  // Review Focus 4
it('sans compte : le code, puis l\'envoi') : utilisateur() null → feuille ouverte, numéro pré-rempli ; connecte émis → creer appelé           // Review Focus 3
it('session expirée : 401, code, mêmes données renvoyées') : creer lève 401 puis répond 201 → creer appelé deux fois avec des champs
    égaux en profondeur ; bn.brouillon effacé ; navigate(['/compte/annonces'], {queryParams: {envoyee: 'BN-4821'}})                       // Review Focus 3
it('erreur du serveur sur un champ : retour à son étape') : 422 {errors: {price_week: ['Prix à la semaine trop élevé.']}}
    → « Étape 3 sur 5 », « Prix à la semaine trop élevé. » sous ce champ
it('photos introuvables : retour aux photos') : 422 {code: 'photos_introuvables', tokens: ['t1']} → marquerDisparues(['t1']), « Étape 2 sur 5 »  // Review Focus 4
it('rechargement : le brouillon revient') : bn.brouillon à l'étape 3 avec 2 photos → « Étape 3 sur 5 », restaurer appelé avec les 2 photos
    et la date du brouillon, « Votre brouillon a été retrouvé. »                                                                     // Review Focus 4
it('coupure à l\'envoi : rien n\'est perdu') : creer lève ErreurApi statut 0 → message, bn.brouillon toujours là
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les règles du formulaire, le brouillon, les cinq étapes et la page**

Balisage et CSS de `espace-bailleur.html` (étapes, vignettes, aperçu).

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm start` ; à 375 px, publier une annonce avec deux photos prises sur le disque, sans être connecté ; recharger la page à l'étape 3 ; finir, saisir le code lu dans `../baill-back/storage/logs/laravel.log`.
Expected: tests verts ; après rechargement, l'étape 3 revient avec les deux photos ; après le code, l'annonce part et `/compte/annonces` affiche le message d'envoi (la page arrive à la tâche 18 : en attendant, l'adresse suffit) ; dans `baill-back`, `php artisan tinker --execute="echo DB::table('annonces')->latest('id')->value('status');"` affiche `en_attente`.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Publier en cinq étapes : brouillon, photos en arrière-plan, code à l'envoi"
```

### Tâche 18 : Mes annonces, modifier une annonce, lien de confirmation

**Fichiers :**
- Créer : `src/app/pages/mes-annonces/{mes-annonces.ts,mes-annonces.html,mes-annonces.css,mes-annonces.spec.ts,modifier.ts,modifier.spec.ts}`, `src/app/pages/confirmation/{confirmation.ts,confirmation.spec.ts}`
- Modifier : `src/app/regles/{annonce-form.ts,annonce-form.spec.ts}`, `src/app/pages/publier/etape-contact.ts`, `src/app/app.routes.ts`, `src/app/app.routes.server.ts`

**Interfaces :**
- Consomme : `BailleurApi`, `ConfirmationApi`, `AnnonceBailleur`, `Stockage`, `ErreurApi`, `AIDE_WHATSAPP` (tâches 1 et 2) ; `MessagesService` (tâche 3) ; `Seo` (tâche 4) ; `dateCourte`, `telephoneLisible` (tâche 5) ; `bn-photo` (tâche 6) ; `bn-feuille` (tâche 9) ; `Introuvable` (tâche 1) ; `SessionService`, `connecteGuard`, `bn-code-sms` (tâche 15) ; `FilePhotos` (tâche 16) ; `schemaAnnonce`, `etapeDe`, les cinq composants d'étape (tâche 17).
- Produit :
  - `annonce-form.ts` :
    - `modeleDepuisAnnonce(a: AnnonceBailleur): ModeleAnnonce` : `location` déduite des prix (les deux → `les_deux`) ; numéros écrits « 6 99 12 34 56 » ; `consent` à `true` (l'accord a été donné à la création) ;
    - `champsModifies(avant: ModeleAnnonce, apres: ModeleAnnonce, tokensAvant: string[], tokensApres: string[]): Partial<ChampsAnnonce>` : seulement les champs changés ; `photos` si la liste ou l'ordre des jetons change ; passer de `les_deux` à `mois` envoie `price_night`, `price_week` et `stay_deposit` à `null` (et l'inverse pour les champs du mois) ; numéros normalisés ;
  - `bn-etape-contact` gagne l'entrée `edition = false` : en modification, pas de case d'accord ;
  - `MesAnnonces` (`bn-mes-annonces`), route `compte/annonces` sous `connecteGuard` :
    - titre « Mes annonces » et bouton « Publier une annonce » ; avec `?envoyee=`, le message « Annonce envoyée. Elle est en attente de relecture. » ; sans annonce, « Vous n'avez pas encore d'annonce. » ;
    - pour chaque annonce de `liste()` : photo de couverture, titre, référence, état (« En attente de relecture », « En ligne », « Refusée », « Masquée », « Louée »), et les compteurs `{v, plural, =1 {1 vue} other {{v} vues}}`, `{w, plural, =1 {1 contact WhatsApp} other {{w} contacts WhatsApp}}`, `{c, plural, =1 {1 appel} other {{c} appels}}` ;
    - selon l'état : en attente, « Envoyée le {date}. Notre équipe la relit avant sa mise en ligne. » ; en ligne, « En ligne depuis le {date}. », « À confirmer avant le {dateCourte(confirm_before)}. » et le lien « Voir l'annonce » ; avec `pending`, « Modifications en relecture depuis le {date} : la version précédente reste en ligne. » ; refusée, « Refusée : {refusal.label}. » et `refusal.text` ; masquée pour disponibilité, « Masquée : confirmez qu'elle est toujours libre pour la remettre en ligne. » ; masquée par l'équipe, « Masquée par notre équipe. », avec le lien « Aide sur WhatsApp » si le réglage existe ; louée, « Louée : elle ne s'affiche plus dans les résultats. » ;
    - actions, d'après les règles du back : en attente → Modifier, Retirer ; en ligne et masquée pour disponibilité → « Toujours libre », « C'est loué », Modifier, Retirer ; louée → « Toujours libre », Modifier, Retirer ; masquée par l'équipe → Retirer ; refusée → « Modifier et renvoyer », Retirer ;
    - « Retirer l'annonce » demande d'abord, dans une feuille : « Retirer cette annonce ? Elle disparaîtra du site et de cette liste. » avec « Retirer » et « Annuler » ;
    - chaque action remplace l'annonce par la réponse et affiche « C'est noté : l'annonce est en ligne. », « C'est noté : l'annonce est marquée louée. » ou « Annonce retirée. » (et la retire de la liste) ; 409 `masquee_par_equipe` : « Votre annonce a été masquée par notre équipe. » ; 409 `action_impossible` : « Cette action n'est pas possible pour cette annonce. » ; 401 : la feuille du code (numéro du compte pré-rempli), puis la même action rejouée ;
  - `ModifierAnnonce` (`bn-modifier-annonce`), route `compte/annonces/:ref` sous `connecteGuard` :
    - `lire(ref)` ; un 404 affiche `<bn-introuvable>` ; sinon `form(modele, schemaAnnonce)` rempli par `modeleDepuisAnnonce`, et un `FilePhotos` fourni par la page, rempli par `restaurer(annonce.photos, Date.now())` ;
    - les cinq étapes en onglets libres (« Le logement », « Les photos », « Le prix », « Les détails », « Contact »), et le bouton « Enregistrer les modifications » ;
    - enregistrer : formulaire invalide → l'onglet du premier champ en erreur ; photos en cours, en échec ou disparues → même règle qu'à la publication ; rien de changé → « Aucune modification. » ; sinon `modifier(ref, champsModifies(...))`, puis, pour une annonce refusée, `action(ref, 'renvoyer')` ; messages « Modifications envoyées. Elles seront en ligne après relecture ; la version actuelle reste visible. » (réponse avec `pending`), « Modifications enregistrées. » ou « Annonce renvoyée en relecture. », puis retour à `/compte/annonces` ;
    - 401 : feuille du code, puis la même requête rejouée avec les mêmes champs ; 422 : messages sous les champs et onglet du premier ; 422 `photos_introuvables` : photos marquées disparues et onglet « Les photos » ; 409 `annonce_retiree` : « Cette annonce a été retirée : elle ne peut plus être modifiée. » ;
  - `Confirmation` (`bn-confirmation`), route `c/:token`, rendue dans le navigateur, `indexer: false` :
    - à l'ouverture, si le jeton n'est pas dans `bn.confirme` (stockage de session) : `repondre(token, 'libre')` une seule fois, puis le jeton y est ajouté ; sinon `lire(token)` ;
    - en ligne : « Merci ! Votre annonce « {title} » à {quartier.name} reste en ligne. », puis « Elle n'est plus libre ? » et le bouton « C'est loué » (`repondre(token, 'louee')`) ;
    - louée : « C'est noté : l'annonce « {title} » est marquée louée. Elle ne s'affiche plus. » et le bouton « Elle est de nouveau libre » (`repondre(token, 'libre')`) ;
    - 409 `masquee_par_equipe` : « Cette annonce a été masquée par notre équipe. Vous ne pouvez pas la remettre en ligne vous-même. » ; 409 `action_impossible` : « Cette annonce ne peut plus être confirmée par ce lien. » ; 404 `lien_inconnu` : « Ce lien n'est pas valable. » ; 410 `lien_expire` : « Ce lien a expiré. Connectez-vous pour gérer vos annonces. » ; sans réseau : « La réponse n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez. » et « Réessayer » ; toujours, en bas, le lien « Mes annonces » ;
  - routes `compte/annonces`, `compte/annonces/:ref` et `c/:token` en `RenderMode.Client`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// annonce-form.spec.ts (ajouts)
it('modèle depuis une annonce') : price_month 25000 et price_night 15000 → location 'les_deux' ; whatsapp '+237699123456' → '6 99 12 34 56' ; consent true
it('seulement les champs modifiés') : loyer 25000 → 30000 → {price_month: 30000}
it('les photos si l\'ordre change') : ['t1', 't2'] → ['t2', 't1'] → {photos: ['t2', 't1']}
it('passer de les deux au mois vide les champs de la nuit') : → {price_night: null, price_week: null, stay_deposit: null}
// mes-annonces.spec.ts (BailleurApi, SessionService simulés)
it('états et compteurs') : en ligne, counters {views: 12, whatsapp: 3, calls: 1} → « En ligne », « 12 vues », « 3 contacts WhatsApp », « 1 appel » ;
    refusée, refusal {label: 'Photos floues', text: 'Merci de reprendre les photos.'} → « Refusée : Photos floues. », « Merci de reprendre les photos. »,
    bouton « Modifier et renvoyer »
it('Toujours libre et C\'est loué') : clic → action('BN-4821', 'libre') ; l'annonce affichée est celle de la réponse ; message
it('masquée par l\'équipe : ni Toujours libre ni C\'est loué')
it('409 masquée par l\'équipe') : action lève 409 'masquee_par_equipe' → « Votre annonce a été masquée par notre équipe. »
it('retirer demande d\'abord') : clic sur « Retirer l'annonce » → feuille ; « Annuler » → aucun appel ; « Retirer » → action('BN-4821', 'retirer'), l'annonce quitte la liste
it('session expirée pendant une action : le code, puis l\'action rejouée') : action lève 401 → feuille ; connecte → action rappelée          // Review Focus 3
it('annonce envoyée') : ?envoyee=BN-4821 → « Annonce envoyée. Elle est en attente de relecture. »
// modifier.spec.ts
it('n\'envoie que les champs modifiés') : loyer changé → modifier('BN-4821', {price_month: 30000}) ; puis navigate(['/compte/annonces'])
it('modifications en relecture') : réponse avec pending → « Modifications envoyées. Elles seront en ligne après relecture ; la version actuelle reste visible. »
it('annonce refusée : modifier, puis renvoyer') : modifier, puis action('BN-4821', 'renvoyer') → « Annonce renvoyée en relecture. »
it('session expirée : le code, puis les mêmes champs') : modifier lève 401 puis répond → deux appels avec des champs égaux en profondeur          // Review Focus 3
it('rien de changé') : « Aucune modification. », aucun appel
// confirmation.spec.ts (ConfirmationApi simulé)
it('confirme une seule fois par session') : première ouverture → repondre(token, 'libre') ; « Merci ! Votre annonce «\u00a0Chambre moderne\u00a0» à Melen reste en ligne. » ;
    seconde ouverture dans la même session → lire(token), repondre non appelé
it('C\'est loué') : clic → repondre(token, 'louee') ; « C'est noté : l'annonce … est marquée louée. Elle ne s'affiche plus. »
it('masquée par l\'équipe') : 409 'masquee_par_equipe' → son message
it('lien expiré ou inconnu') : 410 'lien_expire' → « Ce lien a expiré. Connectez-vous pour gérer vos annonces. » ; 404 'lien_inconnu' → « Ce lien n'est pas valable. »
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : écrire les fonctions de modification, la liste, la page de modification et la confirmation**

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis `npm start` avec le compte de la tâche 17 : ouvrir `/compte/annonces` et modifier le loyer de l'annonce envoyée. Pour le lien de confirmation, poser un jeton sur une annonce de démonstration en ligne, dans `baill-back` : `php artisan tinker --execute="DB::table('annonces')->where('status', 'en_ligne')->limit(1)->update(['confirm_token' => 'Essai123', 'confirm_token_expires_at' => now()->addDay()]);"`, puis ouvrir `http://127.0.0.1:4200/c/Essai123` et le recharger.
Expected: tests verts ; la liste montre l'état et les compteurs ; la modification d'une annonce en attente s'applique tout de suite ; le lien de confirmation affiche « Merci ! … reste en ligne. » et, rechargé, ne renvoie pas de confirmation.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Mes annonces : états, compteurs, actions, modification et lien de confirmation"
```

### Tâche 19 : Pages de l'équipe

**Fichiers :**
- Créer : `src/app/pages/fiche/fiche-corps.ts`, `src/app/pages/equipe/{equipe.routes.ts,coquille.ts,coquille.spec.ts,tableau.ts,relecture.ts,annonce-equipe.ts,annonce-equipe.spec.ts,signalements.ts,signalements.spec.ts,utilisateurs.ts,utilisateurs.spec.ts,membres.ts,membres.spec.ts}`
- Modifier : `src/app/pages/fiche/{fiche.ts,fiche.html}`, `src/app/regles/{annonce-form.ts,annonce-form.spec.ts}`, `src/app/app.routes.ts`, `src/app/app.routes.server.ts`

**Interfaces :**
- Consomme : `EquipeApi`, `AnnonceEquipe`, `SignalementEquipe`, `Tableau`, `MotifRefus`, `User`, `ReferentielService` (tâche 2) ; `MessagesService` (tâche 3) ; `Seo` (tâche 4) ; `ilYA`, `dateCourte`, `prix`, `normaliserTelephone`, `validerTelephone`, `telephoneLisible` (tâche 5) ; `bn-feuille`, `bn-pagination` (tâche 9) ; `bn-galerie`, `bn-vrai-prix` (tâche 11) ; `equipeGuard`, `superAdminGuard`, `SessionService` (tâche 15).
- Produit :
  - `bn-fiche-corps` : le corps de la fiche (galerie, titre, quartier et repère, qui publie, vrai prix, équipements, description, mini-carte), extrait de `bn-fiche` sans changer ses tests ; entrées `fiche: Fiche`, `periode: Periode`, `dates` ;
  - `ficheApercu(a: AnnonceEquipe, quartier: Quartier | undefined, equipements: Equipement[]): Fiche` (`annonce-form.ts`) : la fiche telle que les visiteurs la verront, `publisher_info` tiré de `owner`, toutes les photos de la version proposée ;
  - routes `equipe` (`loadChildren`, `equipeGuard`, `RenderMode.Client`, `indexer: false`) : `''` tableau, `relecture`, `annonces/:ref`, `signalements`, `utilisateurs`, `membres` (`superAdminGuard`) ;
  - `bn-equipe` (coquille) : navigation « Tableau », « Relecture », « Signalements », « Utilisateurs » et, pour le super admin, « Équipe » ; lien actif marqué ;
  - tableau : quatre chiffres de `tableau()`, « Annonces en ligne », « En attente de relecture » (lien vers la relecture), « Signalements ouverts » (lien vers les signalements), « Contacts cette semaine » ;
  - relecture : `relecture(page)`, les plus anciennes d'abord ; pour chacune, couverture, titre, référence, quartier, « Modifications » si `pending`, « Envoyée {ilYA} » (ou depuis `pending.since`), nom du bailleur ; lien vers `annonces/:ref` ; vide : « Aucune annonce à relire. » ;
  - `bn-annonce-equipe` (`annonces/:ref`) :
    - charge `annonce(ref)` et `motifs()` ; `bn-fiche-corps` avec `ficheApercu(...)` ;
    - « Bailleur : {prénom} {nom}, {telephoneLisible}, inscrit le {date} », et « Compte bloqué » si c'est le cas ; « {n} signalements ouverts » avec un lien, s'il y en a ;
    - avec `pending` : « Modifications proposées », un tableau champ par champ (libellés « Titre », « Description », « Loyer par mois », « Avance », « Caution », « Commission de l'agent », « Prix par nuit », « Prix à la semaine », « Caution du séjour », « Équipements », « Photos », « Repère », « Numéro WhatsApp », « Numéro pour les appels », « Type », « Quartier », « Meublé ») avec les colonnes « En ligne » (`live`) et « Proposé » ;
    - « Historique » : « {décision} par {prénom} {nom} le {date} », ou « par le bailleur ou le système » si `by` est `null`, suivi du motif ; décisions : `accepte` « Acceptée », `refuse` « Refusée », `modifications_acceptees` « Modifications acceptées », `modifications_refusees` « Modifications refusées », `masque` « Masquée », `retire` « Retirée », `remis` « Remise en ligne », `signalements_classes` « Signalements classés » ;
    - actions selon l'état : en attente ou modifications proposées → « Accepter », « Refuser » ; en ligne → « Masquer », « Retirer » ; masquée par l'équipe → « Remettre en ligne », « Retirer » ; autre état → « Retirer » ;
    - « Refuser » ouvre une feuille : « Motif » (liste de `motifs()`, libellé selon la langue), « Message au bailleur » (300 caractères au plus, requis pour le motif `autre` : « Précisez le motif. ») → `decider(ref, 'refuser', {reason, text})` ; « Masquer », « Retirer » et « Remettre en ligne » ouvrent une feuille avec « Note interne (facultatif) » → `decider(ref, action, {text})` ;
    - accepter ou refuser ramène à la relecture avec « Annonce acceptée. » ou « Annonce refusée. » ; les autres actions restent sur la page, mise à jour, avec « Annonce masquée. », « Annonce retirée. » ou « Annonce remise en ligne. » ;
    - 409 : `photos_en_traitement` « Des photos sont encore en traitement. Réessayez dans une minute. » ; `photo_en_echec` « Une photo n'a pas pu être traitée : refusez l'annonce ou attendez que le bailleur la remplace. » ; `compte_bloque` « Le compte du bailleur est bloqué. » ; `action_impossible` « Cette action n'est pas possible dans l'état actuel de l'annonce. » ;
  - signalements : `signalements(page)`, frais de visite en tête (ordre de l'API) avec l'étiquette « Frais de visite » ; pour chaque annonce, titre, référence, état, « Depuis le {date} », chaque signalement (motif, commentaire, numéro lisible ou « Sans numéro », date) et le bailleur ; actions « Voir l'annonce », « Masquer », « Retirer », « Bloquer le bailleur » (feuille de confirmation « Bloquer {prénom} {nom} ? Il ne pourra plus se connecter, et ses annonces en ligne seront masquées. ») et « Classer » (note facultative → `classer(ref, text)`, puis l'annonce quitte la liste et « Signalements classés. ») ;
  - utilisateurs : champ « Numéro » dont seuls les chiffres sont envoyés (`utilisateurs(chiffres, page)`, au moins 2 chiffres, sinon la liste complète) ; pour chacun, nom, numéro lisible, rôle, « Actif » ou « Bloqué », `{n, plural, =1 {1 annonce} other {{n} annonces}}`, date d'inscription ; « Bloquer » (même confirmation) ou « Débloquer » ; 403 `action_interdite` : « Impossible : c'est un membre de l'équipe. » ;
  - membres (super admin) : `membres()` ; formulaire « Numéro », « Prénom », « Nom » (`validerTelephone(saisie, true)` avant tout appel) → `ajouterMembre({phone, first_name, last_name})`, puis « {prénom} fait partie de l'équipe. » ; « Retirer de l'équipe » avec confirmation → `retirerMembre(id)` ; 403 `action_interdite` : « Impossible sur votre propre compte ou sur un super admin. ».

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// annonce-form.spec.ts (ajout)
it('aperçu de la fiche pour l\'équipe') : owner {first_name: 'Brice', last_name: 'Talla', created_at: '2026-03-10…'} → publisher_info {first_name: 'Brice', initial: 'T', member_since: '2026-03-10…'}
// coquille.spec.ts
it('l\'onglet Équipe pour le super admin seulement')
// annonce-equipe.spec.ts (EquipeApi simulé)
it('accepter') : decider('BN-4821', 'accepter') → navigate(['/equipe/relecture']), « Annonce acceptée. »
it('refuser avec un motif') : motif 'photos', message 'Photos floues' → decider('BN-4821', 'refuser', {reason: 'photos', text: 'Photos floues'})
it('motif Autre sans message') : « Précisez le motif. », aucun appel
it('photos encore en traitement') : 409 'photos_en_traitement' → « Des photos sont encore en traitement. Réessayez dans une minute. »
it('modifications proposées côte à côte') : pending {fields: ['price_month']}, live {price_month: 25000}, price_month 30000
    → ligne « Loyer par mois », '25\u202f000\u00a0FCFA' et '30\u202f000\u00a0FCFA'
it('historique') : {decision: 'refuse', by: {first_name: 'Awa', last_name: 'Ndiaye'}} → « Refusée par Awa Ndiaye » ; by null → « par le bailleur ou le système »
// signalements.spec.ts
it('frais de visite signalés') : visit_fee true → étiquette « Frais de visite »
it('classer') : classer('BN-4821', 'Vérifié par téléphone') → l'annonce quitte la liste, « Signalements classés. »
it('bloquer le bailleur demande d\'abord') : « Annuler » → aucun appel ; confirmer → bloquer(owner.id)
// utilisateurs.spec.ts
it('cherche avec les chiffres tapés') : '6 99 12' → utilisateurs('69912', 1)
it('bloquer, débloquer') ; it('membre de l\'équipe') : 403 'action_interdite' → « Impossible : c'est un membre de l'équipe. »
// membres.spec.ts
it('ajoute un membre') : '6 77 00 11 22', 'Awa', 'Ndiaye' → ajouterMembre({phone: '+237677001122', first_name: 'Awa', last_name: 'Ndiaye'})
it('numéro refusé : aucun appel') : '222 23 45 67' → « Il faut un numéro de mobile (il commence par 6). »                                  // Review Focus 2
it('super admin : refus') : 403 'action_interdite' → « Impossible sur votre propre compte ou sur un super admin. »
```

- [ ] **Étape 2 : les lancer**

Run: `npm test`
Expected: FAIL.

- [ ] **Étape 3 : extraire `bn-fiche-corps`, puis écrire les pages de l'équipe**

Même style que le reste du site, sans maquette dédiée : cartes blanches sur fond `--bg`, tableaux simples, boutons des maquettes.

- [ ] **Étape 4 : vérifier**

Run: `npm test && npm run i18n` (compléter `messages.en.json`), puis, dans `baill-back`, `SUPER_ADMIN_PHONE=+237677000001 php artisan bailleurnet:super-admin` (numéro de test) ; `npm start`, se connecter avec ce numéro, ouvrir `/equipe`, accepter l'annonce envoyée à la tâche 17, refuser une autre annonce avec un motif, bloquer puis débloquer un utilisateur de démonstration.
Expected: tests verts ; l'annonce acceptée apparaît en ligne sur le site et passe « En ligne » dans « Mes annonces » de son bailleur ; le SMS d'acceptation est écrit dans `../baill-back/storage/logs/laravel.log`.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Pages de l'équipe : tableau, relecture, signalements, utilisateurs et membres"
```

### Tâche 20 : Image Docker et README

**Fichiers :**
- Créer : `Dockerfile`, `.dockerignore`, `README.md`

**Interfaces :**
- Consomme : le build de production (tâche 1) et les variables du serveur (tâche 2).
- Produit :
  - `Dockerfile` en deux étapes : `node:24-alpine` qui fait `npm ci` puis `npm run build` ; puis `node:24-alpine` qui ne copie que `dist/bailleurnet` (le serveur rendu par le build n'a pas besoin de `node_modules`), `ENV NODE_ENV=production PORT=4000`, `USER node`, `EXPOSE 4000`, `HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1:4000/robots.txt || exit 1`, `CMD ["node", "dist/bailleurnet/server/server.mjs"]` ; image `bailleurnet-front:latest`, celle qu'attend le `docker-compose.prod.yml` du back (service `front`, qui reçoit `API_URL_INTERNE=http://web`) ;
  - `.dockerignore` : `node_modules`, `dist`, `.angular`, `.git`, `test-results`, `playwright-report`, `e2e/.etat.json`, `docs` ;
  - `README.md`, en français : « Lancer en local » (Node 24, l'API sur 8010 avec la démonstration et `FRONTEND_URL`, `npm ci`, `npm start`, ouvrir `http://127.0.0.1:4200` et pas `localhost`, à cause du cookie ; `npm run start:en`) ; « Tests » (`npm test`, `npm run test:scripts`, `npm run e2e`) ; « Traductions » (`npm run i18n`, puis compléter `src/locale/messages.en.json`) ; « Rendu côté serveur » (`npm run build`, `npm run serve:ssr`) ; « Variables du serveur » (`PORT`, `API_URL_INTERNE`, `NG_ALLOWED_HOSTS`, `PROXIES_DE_CONFIANCE`, avec leur valeur par défaut) ; « Réglages au build » (`BN_API_URL`, `BN_SITE_URL`, `BN_AIDE_WHATSAPP` dans `angular.json`, dont le numéro d'aide à remplir par l'équipe) ; « Docker » ; « Ancienne application » (branche `up-app`, avec `npm ci` après le changement de branche).

- [ ] **Étape 1 : écrire le Dockerfile, le .dockerignore et le README**

- [ ] **Étape 2 : construire et lancer l'image**

Run:
```bash
docker build -t bailleurnet-front:latest .
docker run -d --rm --name bn-front-essai --network host -e PORT=4310 -e API_URL_INTERNE=http://127.0.0.1:8010 bailleurnet-front:latest
sleep 3
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4310/
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4310/en/
docker exec bn-front-essai whoami
docker stop bn-front-essai
```
Expected: l'image se construit ; `200` et `200` ; `node`. Seul le conteneur `bn-front-essai`, lancé ici, est arrêté.

- [ ] **Étape 3 : commit**

```bash
git add Dockerfile .dockerignore README.md && git commit -m "Image Docker du front et README"
```

### Tâche 21 : Parcours de bout en bout, accessibilité et performance

**Fichiers :**
- Créer : `e2e/{playwright.config.ts,global-setup.ts,outils.ts,chercher.spec.ts,publier.spec.ts,signaler.spec.ts,favoris.spec.ts,accessibilite.spec.ts,performance.spec.ts}`, `scripts/lighthouse.mjs`
- Modifier : `angular.json` (configuration `e2e`), `package.json`

**Interfaces :**
- Consomme : toute l'app ; dans `baill-back`, `php artisan serve`, `migrate:fresh --seed` et `bailleurnet:super-admin`.
- Produit :
  - configuration Angular `e2e` : celle de production, avec `serviceWorker: false`, `outputPath: "dist/e2e"` et les `define` `BN_API_URL` = `"'http://127.0.0.1:8012/api/v1'"`, `BN_SITE_URL` = `"'http://127.0.0.1:4300'"`, `BN_AIDE_WHATSAPP` = `"''"` ;
  - `e2e/playwright.config.ts` : `workers: 1` (une seule base) ; `use: {baseURL: 'http://127.0.0.1:4300', locale: 'fr-FR', timezoneId: 'Africa/Douala'}` ; projets `telephone` (`devices['Pixel 7']`) et `ordinateur` (`devices['Desktop Chrome']`, 1280 × 800) ; deux `webServer` :
    - l'API : `php artisan serve --no-reload --host=127.0.0.1 --port=8012`, lancé dans `../baill-back` (`--no-reload` transmet les variables ci-dessous au serveur au lieu de relire le `.env`), avec `DB_DATABASE=baill_e2e`, `APP_URL=http://127.0.0.1:8012`, `FRONTEND_URL=http://127.0.0.1:4300`, `QUEUE_CONNECTION=sync`, `LOG_CHANNEL=single`, `SMS_DRIVER=log`, `ANTHROPIC_API_KEY=` (vide), `SESSION_SECURE_COOKIE=false`, `PHP_CLI_SERVER_WORKERS=4` ; prêt quand `http://127.0.0.1:8012/api/v1/sante` répond ;
    - le front : `npx ng build --configuration e2e && node dist/e2e/server/server.mjs`, avec `PORT=4300`, `API_URL_INTERNE=http://127.0.0.1:8012` ; prêt quand `http://127.0.0.1:4300/robots.txt` répond ; délai de 5 minutes pour le build ;
  - `e2e/global-setup.ts` : dans `../baill-back`, `php artisan migrate:fresh --seed --force` puis `php artisan bailleurnet:super-admin`, avec `DB_DATABASE=baill_e2e` écrit en dur dans le code (jamais lu de l'environnement, pour ne jamais vider une autre base) et `SUPER_ADMIN_PHONE` tiré au hasard ; écrit ce numéro dans `e2e/.etat.json` ;
  - `e2e/outils.ts` : `numeroAleatoire(): string` (`+2376` suivi de 8 chiffres) ; `lireCode(numero: string): Promise<string>` (attend jusqu'à 10 secondes la dernière ligne `SMS à {numero} : …` de `../baill-back/storage/logs/laravel.log`, et en tire les 6 chiffres) ; `seConnecter(page, numero, noms?: {prenom, nom})` par `/connexion` ; `photoTest(page): Promise<Buffer>` (capture JPEG de 800 × 600 de la page, une vraie photo pour l'envoi) ; `superAdmin(): string` (lu dans `e2e/.etat.json`) ;
  - scripts npm : `e2e` = `playwright test -c e2e/playwright.config.ts` ; dépendances de développement `@axe-core/playwright` 4.14.1 et `lighthouse` 13.9.1 ;
  - `scripts/lighthouse.mjs <url>…` : Lighthouse 13 en mode mobile (bridage simulé par défaut), avec le Chromium de Playwright (`CHROME_PATH`) ; affiche, pour chaque adresse, la note de performance et le LCP ; sort en code 1 si une note est sous 90 ou un LCP à 2 500 ms ou plus.

Les quatre parcours de la conception (5.8), plus la langue anglaise, l'accessibilité et la performance :

- [ ] **Étape 1 : créer la base des tests de bout en bout**

```bash
docker exec baill-mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS baill_e2e; GRANT ALL PRIVILEGES ON baill_e2e.* TO \"baill\"@\"%\";"'
```
Expected: `docker exec baill-mysql sh -c 'mysql -ubaill -p"$MYSQL_PASSWORD" -e "SHOW DATABASES"'` liste `baill_e2e`.

- [ ] **Étape 2 : écrire la configuration, les outils et les parcours**

```ts
// chercher.spec.ts
test('chercher, ouvrir une fiche et WhatsApp') : '/' ; taper « à Melen », Entrée → adresse avec quartier=melen ; étiquette « Melen » ; au moins une carte ;
    onglet « À la nuit », puis « Au mois » ; sur téléphone, « Carte », pastille de Melen, puis « Voir les … à Melen » ;
    ouvrir la première carte → « Le vrai prix » ; context.route('https://wa.me/**', r => r.fulfill({body: 'ok'})) ;
    « Contacter », « Ouvrir WhatsApp » → la fenêtre ouverte arrive sur une adresse qui commence par 'https://wa.me/237' et contient 'text=Bonjour'
test('le même parcours en 3G simulée (téléphone)') : session CDP, Network.emulateNetworkConditions {latency: 150, downloadThroughput: 204800,
    uploadThroughput: 96000} ; de l'accueil à la fiche, puis « Contacter » : chaque étape aboutit en moins de 15 secondes
test('en anglais') : '/en/' → html[lang="en"], h1 « What are you looking for? »
test('adresse bricolée') : '/recherche?periode=mois&max=abc&page=0&type=chateau' → statut 200 et la ligne du nombre                    // Review Focus 5
// publier.spec.ts
test('publier, relire, voir l\'annonce en ligne') : numéro aléatoire ; '/publier' ; Le propriétaire, Non, Chambre, Melen ; photoTest ajoutée,
    « Couverture » visible ; loyer 30000, avance 2, caution 1 ; description de 40 caractères ; numéro WhatsApp, accord ; « Envoyer l'annonce » ;
    « Recevoir le code », lireCode, prénom et nom → '/compte/annonces?envoyee=BN-…', « En attente de relecture » ;
    puis, dans un autre contexte, seConnecter(superAdmin()) ; '/equipe/relecture' ; ouvrir l'annonce ; « Accepter » → « Annonce acceptée. » ;
    puis '/annonce/{ref}' → statut 200 et le titre ; le bailleur voit « En ligne » dans « Mes annonces »
// signaler.spec.ts
test('signaler une annonce') : fiche de démonstration ; « Signaler l'annonce » ; « On m'a demandé de payer la visite » ; envoyer → « Merci. … » ;
    le super admin voit cette annonce en tête de '/equipe/signalements' avec « Frais de visite »
// favoris.spec.ts
test('les favoris') : sur les résultats, cœur de la première carte → '/favoris' : 1 carte ; rechargement : toujours là ; cœur → « Vous n'avez pas encore de favori. »
// accessibilite.spec.ts
test('aucune violation AA') : pour '/', '/recherche?periode=mois', une fiche, '/publier', '/connexion', '/favoris', '/comment-ca-marche' :
    new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze() → violations []
test('le premier Tab mène au lien d\'évitement') : '/' ; Tab → « Aller au contenu » a le focus
// performance.spec.ts (projet telephone seulement)
test('200 000 octets de JavaScript au plus sur l\'accueil') : '/' sans cache, jusqu'à networkidle ; somme de request.sizes().responseBodySize
    des réponses .js → ≤ 200000
test('Lighthouse : 90 et LCP sous 2,5 s') : execFileSync('node', ['scripts/lighthouse.mjs', accueil, résultats, une fiche],
    {env: {CHROME_PATH: chromium.executablePath()}}) sans erreur ; délai de 3 minutes
```

- [ ] **Étape 3 : les lancer**

Run: `npm run e2e`
Expected: tout passe sur les deux projets. Un test qui échoue révèle un défaut d'une tâche précédente : le corriger dans le code concerné, avec un test unitaire qui le montre, puis relancer.

- [ ] **Étape 4 : vérifier l'ensemble**

Run: `npm test && npm run test:scripts && npm run i18n && npm run build && npm run e2e`
Expected: tout est vert ; `npm run i18n` ne signale aucun texte manquant ni périmé ; le build de production passe sans dépasser le budget.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Parcours de bout en bout, accessibilité et performance"
```
