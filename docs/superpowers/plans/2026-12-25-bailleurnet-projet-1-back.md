# BailleurNet, projet 1 : plan du back (baill-back)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** faire de `baill-back` l'API du projet 1 : Laravel 13, connexion par téléphone et code SMS, annonces relues par l'équipe, recherche par phrase avec l'IA en secours, photos sans métadonnées, rappels de disponibilité et images Docker.

**Architecture :** Laravel est mis à jour sur place, de 10 à 13, en gardant la structure actuelle (`app/Http/Kernel.php`, `app/Console/Kernel.php`). On retire d'abord l'ancien code, on met Laravel à jour sur ce code réduit, puis on construit le nouveau modèle de données et l'API `/api/v1`. Les règles métier vivent dans des services (`app/Services/…`) appelés par des contrôleurs minces ; l'agent IA et le paiement restent dans le dépôt, en veille.

**Tech Stack :** PHP 8.3, Laravel 13, Sanctum 4.5, Cashier 16 (en veille), MySQL 8, GD avec JPEG et WebP, PHPUnit 12.5, API Claude en HTTP par le client existant `app/Agent/AnthropicClient.php`, Docker.

**Spec :** `docs/superpowers/specs/2026-12-25-bailleurnet-projet-1-design.md`, à la racine du dossier `baill`, copiée dans le dépôt à la tâche 1. Les maquettes citées sont dans `.superpowers/brainstorm/389402-1798151562/content/`. Le front Angular 22 aura son propre plan ; il s'appuie sur la partie « Contrat de l'API ».

Toutes les commandes se lancent dans `/home/yvaltt/Documents/Projects/baill/baill-back`.

## Global Constraints

- Laravel 13 sur PHP 8.3 ou plus (le poste local a PHP 8.3.37), MySQL 8. PHPUnit reste en 12.5, car la 13 demande PHP 8.4 ; pas de `spatie/laravel-ignition`, pour la même raison.
- Poste local : MySQL dans le conteneur `baill-mysql` sur le port 3307, API sur 8010, front sur 4200. Les ports 8000 et 3306 sont pris par d'autres projets.
- Branche `refonte/projet-1`, partie de `up-app`. Un commit à chaque étape « Commit », message en français ; rien n'est poussé.
- Les tests tournent sur la base `baill_test`, jamais sur `baill_back` (tâche 1).
- Tout est sous `/api/v1`, en JSON. Aucune route GET ne change l'état. Aucune route n'a une closure pour action (`route:cache` doit marcher).
- La session reste un cookie HttpOnly `auth_token`, lu par le middleware actuel `SetAuthorizationFromCookie`.
- Fuseau horaire Africa/Douala pour toutes les dates et les délais : `config/app.php`, et fuseau `+01:00` pour la session MySQL.
- Montants : entiers en FCFA dans l'API ; dans un texte, une espace entre les milliers (« 25 000 FCFA »).
- Règles de confiance : la visite est toujours gratuite ; chaque annonce est relue avant d'être en ligne ; le prix affiché comprend caution, avance et commission ; on indique si l'annonce vient du propriétaire ou d'un agent, et l'agent affiche sa commission ; l'adresse exacte n'est jamais publiée.
- Aucune réponse publique ne contient le numéro d'un bailleur, sauf la route de contact.
- Photos : de 1 à 12 par annonce ; métadonnées, dont la position GPS, retirées à l'enregistrement.
- SMS : seulement le code de connexion, l'acceptation de l'annonce, son refus avec le motif, et le rappel de disponibilité. Chaque SMS tient en 160 caractères de l'alphabet GSM-7.
- Phrases de recherche gardées 90 jours, sans adresse IP.
- IA : modèle réglé par `ANTHROPIC_MODEL` (`claude-haiku-5-5`), 3 secondes au plus, plafond d'appels par jour. Elle n'est jamais indispensable : sans elle, la recherche répond avec les règles.
- Agent IA et ontologie en veille derrière `AGENT_ENABLED=false`. Code de paiement repris tel quel, sans route, sans webhook, sans tâche planifiée.
- Pas de moteur de recherche externe, pas de script tiers.
- Nommage :
  - tables et modèles en français, comme l'existant (`annonces`, `Annonce`) ;
  - colonnes, corps JSON et champs des ressources en anglais, comme l'existant (`title`, `price_month`) ;
  - valeurs d'état, codes d'erreur, chemins d'API, paramètres de filtre et sortie de « comprendre » en français (`en_ligne`, `noms_requis`, `/bailleur/annonces`, `quartier`, `periode`).
- Erreur métier : `{"code": "...", "message": "..."}` plus les champs utiles, avec le statut HTTP (`App\Exceptions\ErreurApi`, tâche 6). Erreur de validation : format de Laravel (`message`, `errors`), statut 422.
- PHPUnit 12 : attributs (`#[DataProvider]`), jamais d'annotations en commentaire.
- Tests : au moins un test de fonctionnalité par route ; tests unitaires du lecteur de phrases avec un corpus d'au moins 100 phrases, dont 80 % comprises par les règles seules.

## Contrat de l'API

**Règles communes**

- Base : `{APP_URL}/api/v1`. Le front envoie ses requêtes avec `withCredentials`. CORS : les origines de `FRONTEND_URL` (liste séparée par des virgules), cookies compris.
- `POST /auth/verifier` pose le cookie `auth_token` : HttpOnly, SameSite Lax, 30 jours, `Secure` selon `SESSION_SECURE_COOKIE`.
- Une référence s'écrit `BN-` suivi de 4 chiffres ou plus ; l'API accepte aussi les minuscules.
- Les GET publics renvoient `Cache-Control: public, max-age=60` (sauf `sante`, `photos` et `confirmation`).
- Le serveur de rendu du front appelle l'API par le réseau interne et lui transmet l'adresse du visiteur dans `X-Forwarded-For`. L'API ne croit cet en-tête que s'il vient d'une adresse de `TRUSTED_PROXIES` (tâche 16). Sans cela, toutes les pages rendues par le front compteraient pour une seule adresse dans les limites de débit. Il l'appelle sous un nom interne (`web` dans le docker-compose) : l'API accepte, en plus de l'hôte de `APP_URL` et de ses sous-domaines, les noms listés dans `HOTES_INTERNES` (tâche 16).
- 401 sans session ; 403 `acces_refuse` si le rôle ne suffit pas ; 404 `introuvable` ; 429 `trop_de_demandes` avec `retry_after` en secondes.
- « équipe » désigne les rôles `admin` et `super_admin`.

**Routes**

| Route | Accès | Entrée | Réponse, erreurs |
|---|---|---|---|
| `GET /sante` | public | | `{statut, base}` ; 503 si la base ne répond pas |
| `GET /villes` | public | | `{data: [{slug, name, has_map}]}`, villes actives |
| `GET /villes/{ville}/quartiers` | public | | `{data: [Quartier]}`, quartiers actifs |
| `GET /villes/{ville}/quartiers/{slug}` | public | | `Quartier` |
| `GET /equipements` | public | | `{data: [{code, label_fr, label_en}]}` |
| `POST /recherche/comprendre` | public, 30/min par IP | `{phrase, ville?}` | `{filters, source, tabs: {mois, nuit}}` ; `source` vaut `regles` ou `regles+ia` |
| `GET /annonces` | public | `ville` (défaut `yaounde`), `periode` (défaut `mois`), `quartier` (slugs séparés par des virgules), `type`, `meuble` (`1` ou `0`), `min`, `max`, `equipements` (codes séparés par des virgules), `arrivee`, `depart`, `page`, `par_page` (20, au plus 50) | `{data: [Carte], meta: {current_page, last_page, per_page, total, tabs, neighbors, without_filter}}` |
| `GET /annonces/lot` | public | `refs` (50 au plus, séparées par des virgules) | `{data: [Carte]}` : celles en ligne, dans l'ordre demandé |
| `GET /annonces/{ref}` | public | `arrivee`, `depart` | `Fiche` ; 404 si elle n'est pas en ligne |
| `GET /annonces/{ref}/similaires` | public | `periode` | `{data: [Carte]}`, 6 au plus |
| `POST /annonces/{ref}/vue` | public, 60/min par IP | | 204 |
| `POST /annonces/{ref}/contact` | public, 60/h par IP | `{channel: whatsapp\|appel}` | `{channel, phone}` |
| `POST /annonces/{ref}/signalements` | public, 5/h par IP | `{reason, comment?, phone?}` | 201 |
| `POST /photos` | public, 120/h par IP | multipart `photo` : jpeg, png ou webp, 10 Mo au plus, 400 px de large au moins | 201 `Photo` |
| `GET /photos/{token}` | public | | `Photo` |
| `GET /confirmation/{token}` | public, 30/min par IP | | `{reference, title, type, quartier: {slug, name}, status, hidden_reason}` ; 404 `lien_inconnu`, 410 `lien_expire` |
| `POST /confirmation/{token}` | public, 30/min par IP | `{reponse: libre\|louee}` | même forme ; 409 `masquee_par_equipe`, `action_impossible` |
| `GET /plan-du-site` | public | | `{quartiers: [{ville, slug}], annonces: [{reference, slug, ville, quartier, updated_at}]}` |
| `POST /auth/code` | public | `{phone, locale?}` | `{expires_in: 600, resend_in: 60}` ; 403 `compte_bloque` ; 429 `trop_tot` ou `trop_de_codes` (+ `retry_after`) |
| `POST /auth/verifier` | public, 10/min par IP | `{phone, code, first_name?, last_name?, locale?}` | `{user, created}` et le cookie ; 422 `code_expire`, `code_invalide` (+ `attempts_left`), `trop_d_essais`, `noms_requis` ; 403 `compte_bloque` |
| `POST /auth/deconnexion` | connecté | | 204, cookie effacé |
| `GET /moi`, `PATCH /moi` | connecté | `{first_name, last_name, email, locale}` | `User` |
| `GET /bailleur/annonces` | connecté | | `{data: [AnnonceBailleur]}`, sans les retirées |
| `POST /bailleur/annonces` | connecté | champs de la tâche 9 | 201 `AnnonceBailleur` ; 422 `photos_introuvables` (+ `tokens`) |
| `GET /bailleur/annonces/{ref}` | son annonce | | `AnnonceBailleur` ; 404 pour l'annonce d'un autre |
| `PATCH /bailleur/annonces/{ref}` | son annonce | champs modifiés | `AnnonceBailleur` ; 409 `annonce_retiree` |
| `POST /bailleur/annonces/{ref}/libre`, `/louee`, `/retirer`, `/renvoyer` | son annonce | | `AnnonceBailleur` ; 409 `masquee_par_equipe`, `action_impossible` |
| `GET /equipe/tableau` | équipe | | `{en_ligne, en_attente, signalements_ouverts, contacts_semaine}` |
| `GET /equipe/relecture` | équipe | `page` | `{data: [AnnonceEquipe], meta}`, les plus anciennes d'abord |
| `GET /equipe/motifs` | équipe | | `{data: [{code, label_fr, label_en}]}` |
| `GET /equipe/annonces/{ref}` | équipe | | `AnnonceEquipe`, quel que soit l'état |
| `POST /equipe/annonces/{ref}/accepter` | équipe | | `AnnonceEquipe` ; 409 `photos_en_traitement`, `photo_en_echec`, `compte_bloque`, `action_impossible` |
| `POST /equipe/annonces/{ref}/refuser` | équipe | `{reason, text?}` | `AnnonceEquipe` |
| `POST /equipe/annonces/{ref}/masquer`, `/retirer`, `/remettre` | équipe | `{text?}` | `AnnonceEquipe` ; 409 `action_impossible`, et `compte_bloque` pour `remettre` |
| `GET /equipe/signalements` | équipe | `page` | `{data: [{annonce: {reference, title, status, hidden_reason, owner: {id, phone, first_name, last_name, status}}, reports: [{reason, comment, reporter_phone, created_at}], visit_fee, since}], meta}`, frais de visite en tête |
| `POST /equipe/annonces/{ref}/signalements/classer` | équipe | `{text?}` | 204 |
| `GET /equipe/utilisateurs` | équipe | `telephone`, `page` | `{data: [User avec status, listings_count], meta}` |
| `POST /equipe/utilisateurs/{id}/bloquer`, `/debloquer` | équipe | | `User` ; 403 `action_interdite` pour un membre de l'équipe |
| `GET /equipe/membres`, `POST /equipe/membres`, `DELETE /equipe/membres/{id}` | super admin | `{phone, first_name, last_name}` | `{data: [User]}`, 201 `User`, 204 ; 403 `action_interdite` sur soi-même ou sur un super admin |

**Ressources**

- **Carte** : `reference`, `slug`, `title`, `type`, `furnished`, `publisher` (`proprietaire` ou `agent`), `quartier {slug, name}`, `photo {color, width, height, sizes: [{w, url}]}` (la couverture), `price_month`, `entry_total`, `commission` (celle de l'agent, comprise dans `entry_total` ; `null` pour un propriétaire ou sans prix au mois), `price_night`, `price_week`, `stay {nights, total}` (si `arrivee` et `depart` sont donnés et qu'il y a un prix par nuit, sinon `null`), `published_at`, `confirmed_at`, `freshness_at`.
- **Fiche** : la carte, plus `description`, `landmark`, `photos` (prêtes, dans l'ordre, de la même forme que `photo`), `equipments [{code, label_fr, label_en}]`, `entry {advance_months, advance, deposit_months, deposit, commission, total}`, `stay_deposit`, `stay {nights, nights_cost, deposit, total}`, `publisher_info {kind, first_name, initial, member_since}`, et `quartier {slug, name, map {x, y}}` (position du quartier ou de son quartier de rattachement).
- **AnnonceBailleur** : les champs modifiables dans leur version proposée (ceux de la tâche 9 sauf `consent` ; `photos` y est une liste de `Photo`), plus `reference`, `slug`, `status`, `hidden_reason`, `refusal {code, label, text}`, `pending {fields, since}`, `counters {views, whatsapp, calls}`, `entry`, `submitted_at`, `published_at`, `confirmed_at`, `confirm_before` (date du masquage sans confirmation).
- **AnnonceEquipe** : AnnonceBailleur, plus `owner {id, phone, first_name, last_name, status, created_at}`, `live` (valeurs en ligne des champs en relecture), `history [{decision, reason_code, reason_text, by, at}]` (`by` vaut `{first_name, last_name}` du membre de l'équipe, ou `null` pour une action du bailleur ou du système), `open_reports`.
- **Quartier** : `slug`, `name`, `map {x, y}` ou `null`, `parent` (slug ou `null`), `neighbors [{slug, name}]`, `stats {mois: {count, median}, nuit: {count, median}}` pour un quartier de la carte, quartiers rattachés compris ; `stats` vaut `null` pour un quartier rattaché, et `median` vaut `null` sous 5 annonces.
- **Photo** : `token`, `status` (`en_cours`, `prete`, `echec`), `width`, `height`, `color`, `sizes [{w, url}]`.
- **User** : `id`, `phone`, `first_name`, `last_name`, `email`, `role`, `locale`, `created_at`.
- **Filtres** (paramètres de `GET /annonces` et `filters` de « comprendre ») : `periode` (`mois`, `nuit` ou `null`), `type`, `meuble` (booléen ou `null`), `quartier` (liste), `min`, `max`, `arrivee`, `depart` (`AAAA-MM-JJ`), `nuits`, `equipements` (codes), `non_compris` (texte). Dans « comprendre », `quartier` est une liste de `{slug, name}`.
- Un filtre `quartier` sur un quartier de la carte comprend ses quartiers rattachés (`melen` donne aussi Obili), comme sa pastille sur la carte. Sur un quartier rattaché, il ne donne que lui. Choix fait ici, à confirmer par l'équipe.
- `min` et `max` portent sur le prix de l'onglet demandé ; les nombres de `tabs` appliquent la même règle à chaque onglet.
- Les dates (`arrivee`, `depart`) ne filtrent jamais les annonces, faute de calendrier avant le projet 4 : elles servent seulement au total du séjour.
- **Méta de `GET /annonces`** : `tabs {mois, nuit}` ; `neighbors` = `{quartiers: [{slug, name}], data: [Carte]}` ; `without_filter` = pour chaque filtre présent parmi `type`, `meuble`, `quartier`, `min`, `max` et `equipements`, le nombre d'annonces sans ce seul filtre. Ces deux derniers valent `null` dès que la liste a un résultat.

## Review Focus

1. **Adresse IP partagée.** Des centaines de visiteurs derrière un même CGNAT d'opérateur ou un cybercafé, ou bien toutes les requêtes vues avec l'adresse du serveur de rendu du front ou du proxy de l'hébergeur. Attendu : les limites par numéro de téléphone sont strictes, celles par IP larges et réglables, et l'IP retenue est celle du visiteur (`X-Forwarded-For` des seuls proxies de confiance). Tests aux tâches 6, 10 et 16.
2. **SMS trop long ou hors GSM-7.** Un quartier au nom long, un motif de refus de 300 caractères, une apostrophe typographique ou un « ê » feraient partir un SMS en deux morceaux ou en Unicode, facturé deux à trois fois. Attendu : chaque SMS est nettoyé et tient en 160 caractères GSM-7. Test à la tâche 6.
3. **IA lente, en refus, ou qui renvoie un JSON invalide.** Attendu : la recherche répond avec le résultat des règles, sans erreur, en un peu plus de 3 secondes au pire. Tests à la tâche 12.
4. **Annonce masquée par l'équipe.** Le bailleur touche « Toujours libre », « C'est loué » ou le lien du SMS. Attendu : l'annonce reste masquée ; seul « Remettre en ligne », côté équipe, la rétablit. Tests aux tâches 9 et 15.
5. **Photos encore en traitement, ou en échec, au moment de l'envoi.** Attendu : l'envoi passe, l'équipe ne peut accepter qu'une fois toutes les photos prêtes, et le public ne voit que des photos prêtes. Tests aux tâches 9, 10 et 14.

## Fichiers

```
app/Enums/                      Role, StatutCompte, StatutAnnonce, TypeLogement, Publieur, RaisonMasquage,
                                MotifSignalement, CanalContact, StatutPhoto, Decision
app/Exceptions/ErreurApi.php    app/Support/Telephone.php    app/Rules/TelephoneValide.php
app/Services/Auth/              CodesConnexion, SessionCookie
app/Services/Sms/               SmsSender, LogSmsSender, Gsm7, MessagesSms, Sms
app/Services/Annonces/          CalculPrix, GenerateurReference, PublicationAnnonce, CycleAnnonce, Journal, Disponibilite
app/Services/Photos/            StockagePhotos, StockageDisques, Retouche, ResultatRetouche
app/Services/Recherche/         Normaliseur, Lexique, Referentiel, FiltresCompris, LecteurPhrase, LecteurIa,
                                Comprehension, RechercheAnnonces, StatsQuartiers
app/Jobs/                       EnvoyerSms, TraiterPhoto
app/Console/Commands/           CreerSuperAdmin, CalculerStatsQuartiers, VerifierDisponibilite, Menage
app/Http/Controllers/V1/        Sante, Auth, Moi, Photo, Ville, Quartier, Equipement, Annonce, Contact,
                                Signalement, Comprendre, Confirmation, PlanDuSite (suffixe Controller)
app/Http/Controllers/V1/Bailleur/AnnonceController.php
app/Http/Controllers/V1/Equipe/ Relecture, Moderation, Signalement, Utilisateur, Membre, Tableau (suffixe Controller)
app/Http/Requests/V1/, app/Http/Resources/
config/bailleurnet.php, config/trustedproxy.php, database/data/yaounde.php, lang/{fr,en}/sms.php
tests/Fakes/SmsFake.php, tests/Fixtures/{photo-gps.jpg, phrases.json}
```

---

### Tâche 1 : Branche, base de test et garde-fou

**Fichiers :**
- Modifier : `phpunit.xml`, `tests/CreatesApplication.php`
- Créer : `tests/Feature/BaseDeTestTest.php` ; copies de la conception et de ce plan sous `docs/superpowers/`

**Interfaces :**
- Produit : une suite de tests qui refuse de démarrer hors de `baill_test`, et ces variables de test : `FRONTEND_URL=http://localhost:4200`, `AGENT_ENABLED=false`, `SMS_DRIVER=log`, `ANTHROPIC_API_KEY` vide, `QUEUE_CONNECTION=sync`, `CACHE_DRIVER=array`.

- [ ] **Étape 1 : créer la branche**

Run: `git status --short && git switch -c refonte/projet-1 up-app`
Expected: aucune ligne de statut, puis `Switched to a new branch 'refonte/projet-1'`.

- [ ] **Étape 2 : créer la base de test**

```bash
docker exec baill-mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS baill_test; GRANT ALL PRIVILEGES ON baill_test.* TO \"baill\"@\"%\";"'
```
Expected: `docker exec baill-mysql sh -c 'mysql -ubaill -p"$MYSQL_PASSWORD" -e "SHOW DATABASES"'` liste `baill_test`.

- [ ] **Étape 3 : écrire le test qui échoue**

```php
// tests/Feature/BaseDeTestTest.php (sans RefreshDatabase)
public function test_les_tests_tournent_sur_baill_test(): void
{
    $this->assertSame('baill_test', DB::connection()->getDatabaseName());
}
```

- [ ] **Étape 4 : le lancer**

Run: `php artisan test --filter=BaseDeTestTest`
Expected: FAIL, `'baill_test'` attendu, `'baill_back'` obtenu.

- [ ] **Étape 5 : régler `phpunit.xml` et le garde-fou**

Dans `<php>`, des `<env ... force="true"/>` pour `DB_CONNECTION=mysql`, `DB_DATABASE=baill_test` et les variables de la partie Interfaces. Dans `CreatesApplication::createApplication()`, juste après `bootstrap()`, lever `RuntimeException('Les tests doivent tourner sur baill_test')` si la base de la connexion par défaut n'est pas `baill_test` : cela passe avant que `RefreshDatabase` ne migre quoi que ce soit.

- [ ] **Étape 6 : vérifier**

Run: `php artisan test --filter=BaseDeTestTest`, puis `docker exec baill-mysql sh -c 'mysql -ubaill -p"$MYSQL_PASSWORD" -e "SELECT COUNT(*) FROM baill_back.users"'` avant et après `php artisan test`.
Expected: PASS ; le nombre d'utilisateurs de `baill_back` ne change pas. Les anciens tests peuvent échouer : ils partent à la tâche 2.

- [ ] **Étape 7 : copier la conception et ce plan, puis commit**

```bash
mkdir -p docs/superpowers/specs docs/superpowers/plans
cp ../docs/superpowers/specs/2026-12-25-bailleurnet-projet-1-design.md docs/superpowers/specs/
cp ../docs/superpowers/plans/2026-12-25-bailleurnet-projet-1-back.md docs/superpowers/plans/
git add phpunit.xml tests/CreatesApplication.php tests/Feature/BaseDeTestTest.php docs/superpowers
git commit -m "Tests sur une base dédiée, conception et plan du projet 1"
```

### Tâche 2 : Retirer l'ancien, mettre l'agent et le paiement en veille

**Fichiers :**
- Supprimer :
  - `app/Http/Controllers/Auth/` (8 fichiers), `app/Http/Requests/Auth/LoginRequest.php`, `routes/auth.php` ;
  - dans `app/Http/Controllers/API/Backend/` : `AdvertiserController`, `AnnonceController`, `CategorieController`, `DashboardAdminController`, `DashboardController`, `PictureController`, `SousCategorieController`, `UserController` ; et `app/Http/Controllers/API/Frontend/DashboardController.php` ;
  - dans `app/Repositories/Backend/` : `AdvertiserRepository`, `CategorieRepository`, `SousCategorieRepository`, `UserRepository` ;
  - `app/Handlers/`, `app/Mail/`, `app/Notifications/`, `resources/views/emails/` ;
  - dans `app/Http/Middleware/` : `Cors`, `DashboardAdmin`, `DashboardAdvertiser`, `UpdateStatutAnnonce`, `EnsureEmailIsVerified` ;
  - dans `app/Models/` : `AccessRight`, `UserAccessRight`, `SousCategorie`, `CategorieSousCateg`, `CategorieAnnonce`, `Picture` ;
  - `app/Console/Commands/ExpireAnnonces.php`, `tests/Feature/Auth/`, `tests/Feature/ExampleTest.php`, `tests/Unit/ExampleTest.php`.
- Garder en veille, sans les modifier :
  - paiement : `app/Http/Controllers/API/Backend/{AbonnementController,ModePaiementController,PaymentController,StripeControllers}.php`, `app/Repositories/Backend/{Abonnement,Annonce,ModePaiement,Paiement}Repository.php`, `app/Repositories/ResourcesRepository.php`, `app/Models/{Abonnement,ModePaiement,Paiement,Profil}.php`, `app/Enums/ProfilCode.php`, `app/Events/CheckPaymentMobile.php`, `app/Listeners/CheckPaymentEventListener.php`, `app/Jobs/TestJob.php`, `app/Services/MobileMoneyService.php`, `app/Console/Commands/CheckPayments.php`, `app/Http/Middleware/VerifyFreemopaySignature.php`, `resources/views/stripe.blade.php` ;
  - agent et ontologie : `app/Agent/`, `app/Http/Controllers/AgentController.php`, `app/Console/Commands/{OntologyGenerateCommand,OntologySyncCommand,OntologyValidateCommand}.php`.
- Modifier : `composer.json`, `app/Http/Kernel.php`, `app/Console/Kernel.php`, `app/Providers/{OntologyServiceProvider,EventServiceProvider,RouteServiceProvider}.php`, `app/Exceptions/Handler.php`, `config/agent.php`, `config/cors.php`, `routes/api.php`, `routes/web.php`, `tests/Feature/Agent/AgentTest.php`
- Créer : `routes/agent.php`, `app/Http/Middleware/ForcerJson.php`, `app/Http/Controllers/V1/SanteController.php`, `docs/projet-2-paiement.md`, `tests/Feature/V1/SanteTest.php`, `tests/Feature/CoupuresTest.php`

**Interfaces :**
- Produit :
  - `routes/api.php` : un groupe `Route::prefix('v1')` où les tâches suivantes ajoutent leurs routes ;
  - groupe `api` : `ForcerJson`, `SetAuthorizationFromCookie`, `throttle:api` (120 par minute, par compte ou par IP), `SubstituteBindings` ;
  - `config('agent.enabled')`, lu dans `AGENT_ENABLED`, faux par défaut ;
  - 404 JSON `{"code": "introuvable", "message": "Introuvable."}` sous `api/*`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// tests/Feature/V1/SanteTest.php
public function test_sante_repond(): void
{
    $this->getJson('/api/v1/sante')->assertOk()->assertExactJson(['statut' => 'ok', 'base' => true]);
}

// tests/Feature/CoupuresTest.php
public function test_aucune_route_de_paiement_d_agent_ou_de_mot_de_passe(): void
{
    $uris = collect(Route::getRoutes())->map(fn ($r) => $r->uri())->implode(' ');
    foreach (['stripe', 'payment', 'paiement', 'freemopay', 'abonnement', 'agent', 'login', 'register', 'password'] as $mot) {
        $this->assertStringNotContainsString($mot, $uris);
    }
}
public function test_l_agent_et_l_ontologie_dorment(): void
{
    $this->assertFalse(app()->bound(\App\Agent\ToolDispatcher::class));
    $origines = collect(Event::getRawListeners()[CommandFinished::class] ?? [])
        ->map(fn ($l) => $l instanceof Closure ? (new ReflectionFunction($l))->getFileName() : null);
    $this->assertNotContains(app_path('Providers/OntologyServiceProvider.php'), $origines);
}
public function test_cors_accepte_le_front_avec_les_cookies(): void
{
    $this->call('OPTIONS', '/api/v1/sante', server: ['HTTP_ORIGIN' => 'http://localhost:4200', 'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST'])
        ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:4200')
        ->assertHeader('Access-Control-Allow-Credentials', 'true');
}
public function test_cors_ignore_les_autres_origines(): void
{
    $this->call('OPTIONS', '/api/v1/sante', server: ['HTTP_ORIGIN' => 'https://exemple.test', 'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST'])
        ->assertHeaderMissing('Access-Control-Allow-Origin');
}
public function test_une_route_inconnue_repond_en_json(): void
{
    $this->get('/api/v1/nexiste-pas')->assertNotFound()->assertJson(['code' => 'introuvable']);
}
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/SanteTest.php tests/Feature/CoupuresTest.php`
Expected: FAIL (route `sante` absente, routes de paiement présentes, en-tête CORS `*`).

- [ ] **Étape 3 : retirer et couper**

- `git rm -r` des fichiers listés ; `composer remove laravel/breeze`.
- `app/Http/Kernel.php` : retirer `\App\Http\Middleware\Cors::class` du middleware global, garder `HandleCors` ; groupe `api` comme dans Interfaces (sans `EnsureFrontendRequestsAreStateful`, qui imposerait le jeton CSRF au front) ; supprimer la propriété `$routeMiddleware` (`cors`, `access.admin`, `access.advertiser`, `verify.freemopay`) et retirer `verified` de `$middlewareAliases`.
- `config/cors.php` : `'paths' => ['api/*']`, `'allowed_origins' => array_map('trim', explode(',', env('FRONTEND_URL', 'http://localhost:4200')))`.
- `config/agent.php` : `'enabled' => (bool) env('AGENT_ENABLED', false)`.
- `OntologyServiceProvider` : le client LLM reste enregistré ; `ToolDispatcher` et l'écoute de `CommandFinished` seulement si `config('agent.enabled')`.
- `RouteServiceProvider` : limiteur `api` à `Limit::perMinute(120)` ; charge `routes/agent.php`, sous le préfixe et le groupe `api`, seulement si l'agent est actif. `routes/agent.php` reprend telles quelles les trois routes actuelles de l'agent (`/agent/chat`, `/agent/stream`, `/agent/session`, limite 30 par minute).
- `routes/api.php` : `Route::prefix('v1')->group(function () { Route::get('sante', SanteController::class); });`. `routes/web.php` : `Route::get('/', SanteController::class)`.
- `SanteController::__invoke(): JsonResponse` : `select 1` ; `{statut: ok, base: true}`, ou 503 `{statut: degrade, base: false}` si la base ne répond pas.
- `ForcerJson::handle()` : pose `Accept: application/json` sur la requête.
- `app/Exceptions/Handler.php` : sous `api/*`, `NotFoundHttpException` donne la 404 JSON des Interfaces.
- `EventServiceProvider` : retirer `Registered => SendEmailVerificationNotification`.
- `app/Console/Kernel.php` : garder seulement `sanctum:prune-expired --hours=24`, chaque jour ; `ontology:sync` seulement si l'agent est actif ; retirer `payments:check` et `annonces:expire`.
- `AgentTest::setUp()` : `$this->markTestSkipped("Agent en veille jusqu'au projet 2")` en première ligne, avant `parent::setUp()`, pour ne jamais lancer les anciennes migrations.
- `docs/projet-2-paiement.md` : la liste des fichiers en veille ci-dessus ; les routes coupées (`/stripe-payment`, `/initiate-payment`, `/check-payment-status/{dataPaiement}`, `/webhook/freemopay/{abonnement_id}/{annonce_id}/{userId}/{paiementId}`, groupes `abonnement_back`, `mode_paiement_back`, `mode_paiement_advert`, routes `update_status` et `update_abonnement`) ; la tâche `payments:check` coupée ; l'alias de middleware `verify.freemopay`, retiré du Kernel avec `$routeMiddleware`.

- [ ] **Étape 4 : vérifier**

Run: `php artisan test && php artisan route:list --except-vendor`
Expected: tests verts, `AgentTest` marqué « skipped » ; seules les routes `/` et `api/v1/sante`.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Retrait de l'ancien code ; agent et paiement en veille"
```

### Tâche 3 : Laravel 10, puis 11, 12 et 13

**Fichiers :**
- Modifier : `composer.json`, `composer.lock`, `config/sanctum.php`, `config/cashier.php` (si le guide de Cashier le demande), `phpunit.xml`, `app/Http/Middleware/VerifyCsrfToken.php`, `docs/projet-2-paiement.md`

**Interfaces :**
- Produit : Laravel 13, Sanctum 4.5, Cashier 16 avec stripe-php 21, Tinker 3, PHPUnit 12.5. La structure `app/Http/Kernel.php` et `app/Console/Kernel.php` reste ; les guides 11, 12 et 13 ne la retirent pas.

Guides officiels : `https://laravel.com/docs/11.x/upgrade`, `/12.x/upgrade` et `/13.x/upgrade`. À chaque version, lire les points « High » et « Medium impact » et appliquer ceux qui touchent ce code ; le message de commit dit lesquels.

- [ ] **Étape 1 : passer à Laravel 11**

```bash
composer remove --dev spatie/laravel-ignition laravel/sail --no-update
composer require "php:^8.3" "laravel/framework:^11.0" "laravel/sanctum:^4.0" "laravel/tinker:^2.9" --no-update
composer require --dev "nunomaduro/collision:^8.1" "phpunit/phpunit:^10.5" --no-update
composer update -W
```
Puis `config/sanctum.php`, clé `middleware` : `authenticate_session` => `Laravel\Sanctum\Http\Middleware\AuthenticateSession::class`, `encrypt_cookies` => `Illuminate\Cookie\Middleware\EncryptCookies::class`, `validate_csrf_token` => `Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class`. Ne pas passer à la nouvelle structure d'application : le guide la dit facultative.

- [ ] **Étape 2 : vérifier Laravel 11, puis commit**

Run: `php artisan --version && php artisan test`
Expected: `Laravel Framework 11.…`, tests verts.
Puis : `git add -A && git commit -m "Laravel 11"`.

- [ ] **Étape 3 : passer à Laravel 12**

```bash
composer require "laravel/framework:^12.0" "laravel/tinker:^2.10" "laravel/cashier:^16.12" "stripe/stripe-php:^21.0" --no-update
composer require --dev "nunomaduro/collision:^8.6" "phpunit/phpunit:^11.5" --no-update
composer update -W
vendor/bin/phpunit --migrate-configuration && rm -f phpunit.xml.bak
```
Carbon 3 devient obligatoire : `diffIn*` renvoie un nombre à virgule, signé. Le nouveau code ne s'en sert pas pour les délais (tâche 15). Lister dans `docs/projet-2-paiement.md` les appels à `diffIn*` du code en veille. Lire `vendor/laravel/cashier/UPGRADE.md` de 15.x à 16.x : appliquer ce qui touche `config/cashier.php` et la table `users` ; noter dans `docs/projet-2-paiement.md`, sans le corriger, ce qui touche le code en veille.

- [ ] **Étape 4 : vérifier Laravel 12, puis commit**

Run: `php artisan --version && php artisan test`
Expected: `Laravel Framework 12.…`, tests verts.
Puis : `git add -A && git commit -m "Laravel 12, Cashier 16"`.

- [ ] **Étape 5 : passer à Laravel 13**

```bash
composer require "laravel/framework:^13.17" "laravel/tinker:^3.0" "laravel/sanctum:^4.5" --no-update
composer require --dev "phpunit/phpunit:^12.5.12" "laravel/pint:^1.27" "mockery/mockery:^1.6" "fakerphp/faker:^1.23" --no-update
composer update -W
vendor/bin/phpunit --migrate-configuration && rm -f phpunit.xml.bak
```
D'après le guide 13 : `App\Http\Middleware\VerifyCsrfToken` hérite désormais de `Illuminate\Foundation\Http\Middleware\PreventRequestForgery`, et `validate_csrf_token` de `config/sanctum.php` pointe sur cette classe. Pour chaque valeur par défaut que le guide dit changée, regarder si le fichier `config/*.php` du projet la fixe déjà ; si oui, rien à faire.

- [ ] **Étape 6 : vérifier Laravel 13, puis commit**

Run: `php artisan --version && php artisan test && composer audit`
Expected: `Laravel Framework 13.…`, tests verts, aucune alerte de sécurité (sinon, mettre à jour le paquet signalé).
Puis : `git add -A && git commit -m "Laravel 13"`.

### Tâche 4 : Nouveau schéma, modèles et énumérations

**Fichiers :**
- Supprimer : `database/migrations/*` (37 fichiers), `database/seeders/*`, `database/factories/*`
- Créer : les migrations `database/migrations/2026_12_26_0000NN_*.php` du tableau ci-dessous ; `app/Enums/{Role,StatutCompte,StatutAnnonce,TypeLogement,Publieur,RaisonMasquage,MotifSignalement,CanalContact,StatutPhoto,Decision}.php` ; `app/Models/{Ville,Quartier,Equipement,Photo,Signalement,Relecture,CodeConnexion,Contact,Recherche}.php` ; `database/factories/{UserFactory,VilleFactory,QuartierFactory,AnnonceFactory,PhotoFactory}.php` ; `database/seeders/DatabaseSeeder.php` (vide pour l'instant) ; `tests/Feature/SchemaTest.php`
- Réécrire : `app/Models/{User,Annonce,Categorie}.php`
- Modifier : `config/app.php` (`'timezone' => 'Africa/Douala'`), `config/database.php` (connexion `mysql` : `'timezone' => '+01:00'`)

**Interfaces :**
- Énumérations, valeurs en chaîne :
  - `Role` : `SuperAdmin = 'super_admin'`, `Admin = 'admin'`, `Annonceur = 'annonceur'` ; `StatutCompte` : `actif`, `bloque` ;
  - `StatutAnnonce` : `brouillon` (réservé au projet 2), `en_attente`, `en_ligne`, `refusee`, `masquee`, `louee`, `retiree` ;
  - `TypeLogement` : `chambre`, `studio`, `appartement`, `maison` ; `Publieur` : `proprietaire`, `agent` ; `RaisonMasquage` : `disponibilite`, `equipe` ;
  - `MotifSignalement` : `frais_de_visite`, `deja_loue`, `prix_faux`, `photos_fausses`, `arnaque`, `autre` ; `CanalContact` : `whatsapp`, `appel` ; `StatutPhoto` : `en_cours`, `prete`, `echec` ;
  - `Decision` : `accepte`, `refuse`, `modifications_acceptees`, `modifications_refusees`, `masque`, `retire`, `remis`, `signalements_classes`.
- Modèles :
  - `User` (HasApiTokens, Billable) : `annonces()`, `estEquipe(): bool`, `estBloque(): bool` ; casts `role` (Role) et `status` (StatutCompte) ;
  - `Ville` : `quartiers()` ;
  - `Quartier` : `ville()`, `parent()`, `enfants()`, `voisins()` (belongsToMany sur `quartier_voisin`) ; `zoneIds(): array` (lui et ses rattachés) ; `prochesIds(): array` (les zones de ses voisins, plus son parent et ses rattachés, sans lui) ;
  - `Annonce` : `user()`, `quartier()`, `categorie()`, `photos()`, `photosEnLigne()` (position non nulle, triées), `equipements()`, `signalements()`, `relectures()`, `contacts()` ; scopes `enLigne()` et `parReference(string $ref)` (insensible à la casse) ; `estMeublee(): bool` (catégorie `meuble`) ; casts des énumérations, `pending_changes` en tableau ;
  - `Photo` : `annonce()`, casts `status` et `sizes` ; `Signalement`, `Relecture`, `Contact` : `annonce()` ; `Relecture::user()`. `Relecture`, `CodeConnexion`, `Contact` et `Recherche` n'ont que `created_at` (`const UPDATED_AT = null`).
- Fabriques :
  - `User::factory()` : téléphone `+2376` suivi de 8 chiffres, actif, vérifié ; états `equipe()`, `superAdmin()`, `bloque()` ;
  - `Annonce::factory()` : référence `BN-` suivie de `fake()->unique()->numberBetween(10000, 99999)` (5 chiffres, pour ne jamais croiser les références à 4 chiffres du générateur dans les tests) ; en ligne, logement non meublé (catégorie `logement`, créée si elle manque), chambre, quartier `melen` s'il existe (sinon un quartier de fabrique), 25 000 par mois, avance 2 mois, caution 1 mois, propriétaire, numéros du propriétaire ; états `meublee()`, `aLaNuit()` (meublé, 15 000 la nuit, 90 000 la semaine, caution 10 000, sans prix au mois), `agent()` (commission 25 000), `enAttente()`, `avecPhotos(int $n = 3)` (photos prêtes, positions 0 à n−1) ;
  - `Photo::factory()` : état `prete()`, tailles `[400, 800]`, 800 × 600, couleur `#177245`.

**Schéma.** Colonnes non nulles sauf mention ; `id` et `timestamps` partout sauf mention.

| Table | Colonnes |
|---|---|
| `users` | `phone` string(16) unique, `phone_verified_at` nullable, `first_name` string(60), `last_name` string(60), `email` nullable, `role` string(20) défaut `annonceur` indexé, `status` string(10) défaut `actif`, `locale` string(2) défaut `fr` ; les colonnes de Cashier viennent de sa migration (ligne suivante) |
| `personal_access_tokens`, `jobs`, `job_batches`, `failed_jobs`, `cache`, `cache_locks`, `subscriptions`, `subscription_items`, colonnes de Cashier sur `users` | schémas fournis par Laravel 13, Sanctum 4 et Cashier 16 : `php artisan make:queue-table`, `make:queue-batches-table`, `make:queue-failed-table`, `make:cache-table`, `vendor:publish --tag=sanctum-migrations`, `vendor:publish --tag=cashier-migrations` |
| `villes` | `slug` unique, `name`, `active` bool, `has_map` bool |
| `quartiers` | `ville_id` fk, `slug`, `name`, `aliases` json, `landmarks` json, `map_x` et `map_y` smallint nullables, `parent_id` fk `quartiers` nullable, `active` bool, `month_count` et `night_count` uint défaut 0, `month_median` et `night_median` uint nullables, `stats_at` nullable ; unique (`ville_id`, `slug`) |
| `quartier_voisin` | `quartier_id`, `voisin_id` (fk `quartiers`), clé primaire sur les deux, sans timestamps |
| `categories` | `code` unique, `name_fr`, `name_en`, `active` bool |
| `equipements` | `code` unique, `label_fr`, `label_en`, `position` tinyint |
| `annonces` | `reference` string(12) unique, `user_id` fk, `categorie_id` fk, `quartier_id` fk, `publisher` string(12), `type` string(12), `title` string(90), `slug` string(120), `description` text, `landmark` string(120) nullable, `whatsapp_phone` et `call_phone` string(16), `contact_consent_at` ; entiers non signés nullables `price_month`, `advance_months`, `deposit_months`, `agent_commission`, `price_night`, `price_week`, `stay_deposit` ; `status` string(12), `hidden_reason` string(15) nullable, `refusal_code` string(20) nullable, `refusal_text` string(300) nullable, `pending_changes` json nullable ; dates nullables `pending_since`, `submitted_at`, `published_at`, `confirmed_at`, `freshness_at`, `reminder_sent_at`, `confirm_token_expires_at` ; `confirm_token` string(8) unique nullable ; `views_count`, `whatsapp_count`, `call_count` uint défaut 0 ; index (`status`, `quartier_id`), (`status`, `price_month`), (`status`, `price_night`), (`status`, `freshness_at`), (`status`, `categorie_id`), (`user_id`) |
| `annonce_equipement` | `annonce_id` (cascade), `equipement_id`, clé primaire sur les deux, sans timestamps |
| `photos` | `token` string(32) unique, `annonce_id` fk nullable (cascade), `position` tinyint nullable, `status` string(10), `width` et `height` smallint nullables, `color` string(7) nullable, `sizes` json nullable |
| `signalements` | `annonce_id` fk (cascade), `reason` string(20), `comment` text nullable, `reporter_phone` string(16) nullable, `status` string(10) défaut `ouvert`, `closed_by` fk `users` nullable, `closed_at` nullable ; index (`status`, `reason`) |
| `relectures` | `annonce_id` fk (cascade), `user_id` fk, `decision` string(30), `reason_code` string(20) nullable, `reason_text` string(300) nullable, `created_at` |
| `codes_connexion` | `phone` string(16) indexé, `code_hash` string(64), `attempts` tinyint défaut 0, `expires_at`, `consumed_at` nullable, `created_at` |
| `contacts` | `annonce_id` fk (cascade), `channel` string(10), `created_at` indexé |
| `recherches` | `phrase` string(300), `filters` json, `used_ai` bool, `results_month` et `results_night` uint, `created_at` indexé |
| `abonnements`, `mode_paiements`, `paiements` | les colonnes finales des anciennes migrations : `2024_08_22_184546`, `2024_08_22_185000`, `2024_08_23_131655`, `2024_10_25_123007`, `2025_01_29_185338`, `2025_03_07_213131`, `2025_05_13_160837`, `2025_05_20_112939`, `2025_06_25_193419` |

- [ ] **Étape 1 : relever les tables de paiement**

Lire les 9 migrations de paiement citées et noter les colonnes finales de chaque table, en tenant compte des modifications successives. La table `profils` n'est pas recréée, le rôle la remplace ; les tables de Cashier suivent désormais le schéma de Cashier 16. Noter les deux dans `docs/projet-2-paiement.md`, car le code en veille s'y réfère encore.

- [ ] **Étape 2 : écrire les tests qui échouent**

```php
// tests/Feature/SchemaTest.php (RefreshDatabase)
public function test_toutes_les_tables_existent(): void
{
    foreach (['users', 'personal_access_tokens', 'jobs', 'job_batches', 'failed_jobs', 'cache', 'cache_locks',
        'villes', 'quartiers', 'quartier_voisin', 'categories', 'equipements', 'annonces', 'annonce_equipement',
        'photos', 'signalements', 'relectures', 'codes_connexion', 'contacts', 'recherches',
        'abonnements', 'mode_paiements', 'paiements', 'subscriptions', 'subscription_items'] as $table) {
        $this->assertTrue(Schema::hasTable($table), $table);
    }
}
public function test_une_annonce_de_fabrique_a_ses_relations(): void
{
    $annonce = Annonce::factory()->avecPhotos(2)->create();
    $this->assertSame(StatutAnnonce::EnLigne, $annonce->status);
    $this->assertCount(2, $annonce->photosEnLigne);
    $this->assertNotNull($annonce->quartier->ville);
    $this->assertSame(1, Annonce::enLigne()->parReference(strtolower($annonce->reference))->count());
}
public function test_les_dates_sont_a_l_heure_de_douala(): void
{
    $this->assertSame('Africa/Douala', now()->timezoneName);
    $this->assertSame('+01:00', DB::selectOne('select @@session.time_zone as tz')->tz);
}
```

- [ ] **Étape 3 : les lancer**

Run: `php artisan test tests/Feature/SchemaTest.php`
Expected: FAIL (anciennes tables, classes manquantes).

- [ ] **Étape 4 : écrire le schéma, les modèles, les énumérations et les fabriques**

Supprimer les anciens fichiers ; écrire les migrations dans l'ordre des clés étrangères ; régler les deux fuseaux.

- [ ] **Étape 5 : vérifier**

Run: `php artisan test && php artisan migrate:fresh`
Expected: tests verts ; `migrate:fresh` sur `baill_back` passe. Cela efface la base locale, ce qui est voulu : il n'y a aucune donnée à reprendre.

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Nouveau modèle de données"
```

### Tâche 5 : Référentiel de Yaoundé

**Fichiers :**
- Créer : `database/data/yaounde.php`, `database/seeders/{ReferentielSeeder,VillesQuartiersSeeder,CategoriesSeeder,EquipementsSeeder}.php`, `tests/Feature/ReferentielTest.php`
- Modifier : `database/seeders/DatabaseSeeder.php` (appelle `ReferentielSeeder`), `tests/TestCase.php`

**Interfaces :**
- Produit :
  - `ReferentielSeeder`, qui appelle les trois autres et se rejoue sans doublon (`updateOrCreate` sur le slug ou le code) ;
  - `Tests\TestCase` : `protected $seed = true;`, `protected $seeder = ReferentielSeeder::class;` et l'aide `quartier(string $slug): Quartier`. Tout test avec `RefreshDatabase` a donc le référentiel ;
  - `database/data/yaounde.php` : une liste de `['name', 'slug', 'map' => [x, y] ou null, 'parent' => slug ou null, 'aliases' => [...], 'landmarks' => [...]]`, que l'équipe relira.

Quartiers de la carte, à la position de leur nom dans la carte des maquettes (symbole `#ybase` de `parcours-recherche.html`) :

| Quartier | x, y | Variantes et repères, au moins |
|---|---|---|
| Bastos | 300, 146 | carrefour bastos, ambassades |
| Tsinga | 205, 176 | |
| Nlongkak | 335, 216 | longkak, carrefour nlongkak |
| Etoa-Meki | 410, 200 | etoameki, etoa |
| Omnisport | 480, 176 | omnisports, stade omnisport |
| Ngousso | 528, 120 | hôpital général |
| Essos | 455, 272 | esos, carrefour essos |
| Centre-ville | 305, 296 | centre, downtown, city centre, poste centrale, marché central |
| Melen | 180, 304 | carrefour melen |
| Ngoa-Ekellé | 212, 356 | ngoa, ngoa ekele, poly, polytechnique, université de yaoundé 1, uy1, cité u |
| Mvog-Mbi | 334, 388 | mvogmbi, carrefour mvog-mbi |
| Biyem-Assi | 150, 438 | biyemassi, biyem, carrefour biyem-assi |
| Odza | 455, 466 | carrefour odza |

Quartiers rattachés, sans position :
- Melen : Obili. Biyem-Assi : Mendong, Etoug-Ebe, Damas, Simbock, Jouvence.
- Mvog-Mbi : Efoulan, Nsam, Emombo, Mvog-Atangana Mballa. Odza : Mvan, Ekounou, Ekié.
- Essos : Mimboman, Kondengui, Mvog-Ada, Nkolndongo. Omnisport : Mfandena. Etoa-Meki : Nkol-Eton, Mballa II.
- Nlongkak : Elig-Essono, Briqueterie. Centre-ville : Mokolo (repère : marché mokolo), Hippodrome.
- Tsinga : Madagascar, Messa, Oyom-Abang, Nkolbisson. Bastos : Etoudi (repère : palais de l'unité), Emana, Golf, Santa Barbara.
- Ngousso : Nkolmesseng, Ekoumdoum.

Voisins, calculés par le seeder : pour un quartier de la carte, les 3 autres quartiers de la carte les plus proches (distance entre les positions) ; pour un quartier rattaché, son quartier de rattachement et les voisins de celui-ci.

Villes : `yaounde` (Yaoundé, active, avec carte) et `douala` (Douala, inactive, sans carte ni quartier).

Catégories : `meuble` (Meublé, Furnished) et `logement` (Logement, Housing) actives. Inactives, celles de l'ancien `CategorieTableSeeder` : `consultation` (Consultation), `chantier` (Constructor), `vehicule` (Vehicle), `sejour` (Stay), `evenementiel` (Events), `terrain_non_bati` (Agricultural land), `habitation` (House), `espace_commercial` (Offices and shops), `technicien` (Technician), `securite` (Security), `site_touristique` (Tourist resort).

Équipements, dans cet ordre (code, français, anglais) : `compteur_individuel` Compteur individuel, Individual meter ; `douche_interne` Douche interne, Private shower ; `forage` Forage, Borehole water ; `gardien` Gardien, Security guard ; `placard` Placard, Wardrobe ; `route_bitumee` Route bitumée, Paved road ; `wifi` Wifi, Wi-Fi ; `climatisation` Climatisation, Air conditioning ; `groupe_electrogene` Groupe électrogène, Generator ; `parking` Parking, Parking ; `television` Télévision, Television ; `cuisine_equipee` Cuisine équipée, Equipped kitchen.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// tests/Feature/ReferentielTest.php (RefreshDatabase)
public function test_yaounde_active_et_douala_prevue(): void
{
    $this->assertTrue(Ville::where('slug', 'yaounde')->value('active'));
    $this->assertFalse(Ville::where('slug', 'douala')->value('active'));
}
public function test_treize_quartiers_sur_la_carte(): void
{
    $this->assertSame(13, Quartier::whereNotNull('map_x')->count());
    $melen = $this->quartier('melen');
    $this->assertSame([180, 304], [$melen->map_x, $melen->map_y]);
}
public function test_les_voisins_de_melen(): void
{
    $this->assertEqualsCanonicalizing(['ngoa-ekelle', 'centre-ville', 'tsinga'], $this->quartier('melen')->voisins->pluck('slug')->all());
}
public function test_obili_est_rattache_a_melen(): void
{
    $obili = $this->quartier('obili');
    $this->assertSame('melen', $obili->parent->slug);
    $this->assertEqualsCanonicalizing(['melen', 'ngoa-ekelle', 'centre-ville', 'tsinga'], $obili->voisins->pluck('slug')->all());
}
public function test_categories_et_equipements(): void
{
    $this->assertEqualsCanonicalizing(['logement', 'meuble'], Categorie::where('active', true)->pluck('code')->all());
    $this->assertSame(11, Categorie::where('active', false)->count());
    $this->assertSame(['compteur_individuel', 'douche_interne', 'forage', 'gardien', 'placard', 'route_bitumee',
        'wifi', 'climatisation', 'groupe_electrogene', 'parking', 'television', 'cuisine_equipee'],
        Equipement::orderBy('position')->pluck('code')->all());
}
public function test_le_seed_se_rejoue_sans_doublon(): void
{
    $avant = Quartier::count();
    $this->seed(ReferentielSeeder::class);
    $this->assertSame($avant, Quartier::count());
}
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/ReferentielTest.php`
Expected: FAIL (`ReferentielSeeder` introuvable).

- [ ] **Étape 3 : écrire les données, les seeders et le réglage de `TestCase`**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test && php artisan migrate:fresh --seed`
Expected: tests verts ; la base locale contient Yaoundé, ses 47 quartiers (13 sur la carte, 34 rattachés), les catégories et les équipements.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Référentiel de Yaoundé : quartiers, catégories, équipements"
```

### Tâche 6 : Connexion par téléphone et code SMS

**Fichiers :**
- Créer : `config/bailleurnet.php`, `app/Support/Telephone.php`, `app/Rules/TelephoneValide.php`, `app/Exceptions/ErreurApi.php`, `app/Services/Sms/{SmsSender,LogSmsSender,Gsm7,MessagesSms,Sms}.php`, `app/Jobs/EnvoyerSms.php`, `app/Services/Auth/{CodesConnexion,SessionCookie}.php`, `app/Http/Controllers/V1/{AuthController,MoiController}.php`, `app/Http/Requests/V1/{DemanderCodeRequest,VerifierCodeRequest,ModifierMoiRequest}.php`, `app/Http/Resources/UserResource.php`, `app/Http/Middleware/ExigerRole.php`, `app/Console/Commands/CreerSuperAdmin.php`, `lang/fr/sms.php`, `lang/en/sms.php`, `tests/Fakes/SmsFake.php`, `tests/Unit/{TelephoneTest,Gsm7Test}.php`, `tests/Feature/V1/{AuthTest,MoiTest,RoleTest,SmsTest}.php`, `tests/Feature/SuperAdminTest.php`
- Modifier : `config/sanctum.php` (`'expiration' => 60 * 24 * 30`), `app/Http/Kernel.php` (alias `role`), `app/Providers/AppServiceProvider.php` (`SmsSender` lié à `LogSmsSender` quand `bailleurnet.sms.pilote` vaut `log`), `app/Providers/RouteServiceProvider.php` (limiteur `verifier`), `app/Exceptions/Handler.php` (rendu de `ErreurApi` et des 429), `routes/api.php`, `tests/TestCase.php` (aide `fauxSms()`)

**Interfaces :**
- Consomme : `User`, `CodeConnexion`, `Annonce` (tâche 4) ; référentiel (tâche 5).
- Produit :
  - `Telephone::normaliser(string $saisie): ?string` (`+237` suivi de 9 chiffres, ou `null`) ; `Telephone::estMobile(string $e164): bool` (9 chiffres commençant par 6) ;
  - `new TelephoneValide(bool $mobile = false)` : règle de validation ;
  - `new ErreurApi(string $code, string $message, int $statut = 422, array $donnees = [])`, rendue en `{code, message, ...donnees}` ; une limite de débit dépassée (`ThrottleRequestsException`) est rendue en 429 `{code: "trop_de_demandes", message, retry_after}`, `retry_after` venant de l'en-tête `Retry-After` ;
  - `SmsSender::envoyer(string $telephone, string $texte): void` ;
  - `Sms::envoyer(string $telephone, string $texte): void` : nettoie avec `Gsm7`, lève `LogicException` au-delà de 160 caractères, puis place `EnvoyerSms` dans la file ;
  - `Gsm7::nettoyer(string $texte): string`, `Gsm7::estCompatible(string $texte): bool`, `Gsm7::tronquer(string $texte, int $max): string` (finit par `...` si coupé) ;
  - `MessagesSms` : `code(string $code, string $langue): string`, `acceptee(Annonce $a, bool $modifications): string`, `refusee(Annonce $a, string $motif, bool $modifications): string`, `rappel(Annonce $a, string $lien): string` (langue : `$a->user->locale`) ;
  - `CodesConnexion::demander(string $telephone, string $ip, string $langue): void` et `CodesConnexion::verifier(string $telephone, string $code, ?string $prenom, ?string $nom, string $langue): array{0: User, 1: bool}` (le booléen dit si le compte vient d'être créé) ; erreurs `ErreurApi` du contrat ;
  - `SessionCookie::ouvrir(User $u): Cookie`, `SessionCookie::fermer(): Cookie` ;
  - alias de middleware `role` (`role:admin,super_admin`), 403 `acces_refuse` ;
  - commande `bailleurnet:super-admin {--prenom=} {--nom=}`, numéro lu dans `bailleurnet.super_admin_telephone` (`SUPER_ADMIN_PHONE`) ;
  - `Tests\Fakes\SmsFake` : `envoyes(): array`, `dernierPour(string $tel): ?string`, `assertEnvoye(string $tel, string $contient)`, `assertRienEnvoye()` ; `TestCase::fauxSms(): SmsFake` le lie au conteneur ;
  - routes `POST v1/auth/code`, `POST v1/auth/verifier`, `POST v1/auth/deconnexion`, `GET v1/moi`, `PATCH v1/moi`.

`config/bailleurnet.php`, lu par toutes les tâches suivantes :

```php
return [
    'frontend_url' => trim(explode(',', env('FRONTEND_URL', 'http://localhost:4200'))[0]),
    'super_admin_telephone' => env('SUPER_ADMIN_PHONE'),
    'sms' => ['pilote' => env('SMS_DRIVER', 'log')],
    'otp' => ['longueur' => 6, 'validite_minutes' => 10, 'essais_max' => 5, 'delai_renvoi_secondes' => 60,
        'max_par_numero_par_jour' => 5, 'max_par_ip_par_heure' => (int) env('OTP_MAX_PAR_IP', 30)],
    'session_jours' => 30,
    'limites' => ['verifier_par_minute' => 10, 'comprendre_par_minute' => 30, 'contact_par_heure' => 60,
        'vue_par_minute' => 60, 'signalement_par_heure' => 5, 'photos_par_heure' => 120, 'confirmation_par_minute' => 30],
    'photos' => ['min' => 1, 'max' => 12, 'largeurs' => [400, 800, 1600], 'largeur_min' => 400, 'taille_max_ko' => 10240,
        'origine_max_px' => 2560, 'qualite_jpeg' => 85, 'qualite_webp' => 75, 'orphelines_heures' => 24],
    'stats' => ['mediane_a_partir_de' => 5, 'arrondi' => 1000],
    'disponibilite' => ['rappel_jour' => 14, 'masquage_jour' => 15, 'lien_jours' => 7, 'remonter_tous_les_jours' => 7],
    'recherche' => ['ia_delai_secondes' => 3, 'ia_plafond_jour' => (int) env('SEARCH_AI_DAILY_LIMIT', 500),
        'ia_cache_jours' => 30, 'conservation_jours' => 90],
    'motifs_refus' => [
        'photos' => ['fr' => 'Les photos ne montrent pas bien le logement', 'en' => 'The photos do not show the place clearly'],
        'prix' => ['fr' => "Le prix ou les frais à l'entrée sont incomplets", 'en' => 'The price or move-in costs are incomplete'],
        'doublon' => ['fr' => 'Cette annonce existe déjà', 'en' => 'This listing already exists'],
        'contenu' => ['fr' => 'Le texte contient un numéro, un lien ou un contenu interdit', 'en' => 'The text contains a phone number, a link or forbidden content'],
        'hors_sujet' => ['fr' => "Ce n'est pas un logement à louer", 'en' => 'This is not a place for rent'],
        'autre' => ['fr' => 'Autre motif', 'en' => 'Other reason'],
    ],
];
```

Textes des SMS, dans `lang/fr/sms.php` ; ceux de `lang/en/sms.php` en sont la traduction, sous les mêmes contraintes :

```php
'code' => 'BailleurNet : votre code est :code. Il expire dans 10 minutes. Ne le donnez à personne.',
'acceptee' => "BailleurNet : votre annonce :ref (:type à :quartier) est en ligne. Confirmez tous les 15 jours qu'elle est libre.",
'acceptee_modifications' => "BailleurNet : vos modifications de l'annonce :ref sont en ligne.",
'refusee' => "BailleurNet : votre annonce :ref n'a pas été acceptée. Motif : :motif. Corrigez-la dans Mes annonces.",
'refusee_modifications' => "BailleurNet : vos modifications de l'annonce :ref n'ont pas été acceptées. Motif : :motif.",
'rappel' => 'BailleurNet : votre logement :ref (:type à :quartier) est-il toujours libre ? Confirmez : :lien',
'types' => ['chambre' => 'chambre', 'studio' => 'studio', 'appartement' => 'appartement', 'maison' => 'maison'],
```
Le quartier est coupé à 24 caractères ; le motif est coupé pour que le SMS entier tienne en 160 caractères.

- [ ] **Étape 1 : écrire les tests unitaires qui échouent**

```php
// tests/Unit/TelephoneTest.php
#[DataProvider('saisies')]
public function test_normaliser(string $saisie, ?string $attendu): void
{
    $this->assertSame($attendu, Telephone::normaliser($saisie));
}
public static function saisies(): array
{
    return [['6 99 12 34 56', '+237699123456'], ['+237 699-12-34-56', '+237699123456'], ['00237699123456', '+237699123456'],
        ['237699123456', '+237699123456'], ['222 23 45 67', '+237222234567'], ['69912345', null], ['+33612345678', null], ['abc', null]];
}
public function test_mobile(): void
{
    $this->assertTrue(Telephone::estMobile('+237699123456'));
    $this->assertFalse(Telephone::estMobile('+237222234567'));
}

// tests/Unit/Gsm7Test.php
public function test_nettoyer(): void
{
    $this->assertSame('Ngoa-Ekellé "près" de l\'hopital... ca', Gsm7::nettoyer('Ngoa-Ekellé «près» de l’hôpital… ça'));
    $this->assertTrue(Gsm7::estCompatible(Gsm7::nettoyer('Œuvre ê î ô û ç — test')));
    $this->assertSame('abcdefg...', Gsm7::tronquer('abcdefghijklmnop', 10));
}
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Unit`
Expected: FAIL (classes `Telephone` et `Gsm7` introuvables).

- [ ] **Étape 3 : écrire `Telephone`, `Gsm7`, `ErreurApi` et `TelephoneValide`**

`Gsm7::nettoyer` remplace ê ë → e, â → a, î ï → i, ô → o, û → u, ç → c, œ → oe (et les majuscules), les guillemets « » “ ” → `"`, les apostrophes ’ ‘ → `'`, … → `...`, – — → `-`, les espaces insécables → espace ; les caractères de l'extension GSM-7, qui comptent double, sont remplacés (`€` → `EUR`, crochets et accolades → parenthèses, `~` → `-`, `\` et `|` → `/`, `^` retiré) ; enfin, tout caractère hors de l'alphabet GSM-7 de base est retiré. Les é, è, à, ù, ì, ò en font partie et restent.

- [ ] **Étape 4 : vérifier**

Run: `php artisan test tests/Unit`
Expected: PASS.

- [ ] **Étape 5 : écrire les tests de fonctionnalité qui échouent**

```php
// tests/Feature/V1/AuthTest.php (RefreshDatabase ; $sms = $this->fauxSms())
test_demander_un_code_envoie_un_sms:
    $this->postJson('/api/v1/auth/code', ['phone' => '6 99 12 34 56'])->assertOk()->assertExactJson(['expires_in' => 600, 'resend_in' => 60]);
    $sms->assertEnvoye('+237699123456', 'votre code est');
test_un_numero_fixe_ne_sert_pas_a_se_connecter: phone '222 23 45 67' → 422, assertJsonValidationErrors('phone')
test_renvoi_avant_60_secondes: deuxième demande → 429, code 'trop_tot', retry_after entre 1 et 60
test_cinq_codes_par_jour_et_par_numero: 5 demandes à 61 s d'écart ($this->travel(61)->seconds()) → la 6e : 429 'trop_de_codes'
test_une_ip_partagee_ne_bloque_pas_des_numeros_differents: 25 numéros différents, même IP → 25 réponses 200      // Review Focus 1
test_limite_par_ip: config(['bailleurnet.otp.max_par_ip_par_heure' => 3]) → 4e numéro de la même IP : 429 'trop_de_demandes'
test_limite_de_verification: 11 vérifications en une minute depuis la même IP → la 11e : 429 'trop_de_demandes', retry_after > 0
test_un_compte_bloque_ne_recoit_pas_de_code: 403 'compte_bloque' ; $sms->assertRienEnvoye()
test_verifier_cree_le_compte_et_pose_le_cookie: code lu dans le SMS (/\d{6}/) ; verifier avec first_name 'Paul', last_name 'Mbarga'
    → 200, created true, user.role 'annonceur' ; phone_verified_at rempli ;
    $c = $reponse->getCookie('auth_token', false) : isHttpOnly(), getSameSite() === 'lax', expire dans 30 jours (à 5 s près)
test_nouveau_compte_sans_nom_ne_consomme_pas_le_code: sans noms → 422 'noms_requis' ; le même code avec les noms → 200
test_code_faux: 422 'code_invalide', attempts_left 4 ; après 5 essais faux, le bon code → 422 'trop_d_essais'
test_code_expire: $this->travel(11)->minutes() → 422 'code_expire'
test_code_deja_utilise: second verifier avec le même code → 422 'code_expire'
test_compte_existant_sans_nom: 200, created false
test_le_cookie_ouvre_la_session: withUnencryptedCookie('auth_token', $jeton)->getJson('/api/v1/moi') → 200
test_deconnexion: 204, jeton supprimé, assertCookieExpired('auth_token')

// tests/Feature/V1/MoiTest.php
test_moi_sans_session: 401
test_modifier_moi: PATCH first_name, email, locale 'en' → 200 ; locale 'de' → 422

// tests/Feature/V1/RoleTest.php : route de test déclarée dans le test,
// middleware ['api', 'auth:sanctum', 'role:admin,super_admin'], GET /api/_test/role
test_role_equipe: annonceur → 403 'acces_refuse' ; admin → 200 ; super_admin → 200

// tests/Feature/V1/SmsTest.php — Review Focus 2
test_chaque_sms_tient_en_160_caracteres_gsm7:
    annonce BN-99999, type appartement, quartier 'Mvog-Atangana Mballa', motif de 300 caractères contenant « ’ ê ;
    pour les locales fr et en, chaque texte de code('482913'), acceptee(false|true), refusee($motif, false|true)
    et rappel('https://bailleurnet.com/en/c/Ab3dE9xZ') : mb_strlen ≤ 160 et Gsm7::estCompatible
test_un_texte_trop_long_n_est_pas_envoye: Sms::envoyer('+237699123456', str_repeat('a', 161)) → LogicException
test_en_local_le_sms_va_dans_le_journal: Log::spy() ; LogSmsSender::envoyer → Log::info reçu avec le numéro et le texte

// tests/Feature/SuperAdminTest.php
test_creer_le_super_admin: config(['bailleurnet.super_admin_telephone' => '+237699000001']) ;
    artisan('bailleurnet:super-admin', ['--prenom' => 'Awa', '--nom' => 'Ndzi'])->assertSuccessful() ; rôle super_admin ;
    relancée, elle ne crée pas de doublon
test_sans_numero_configure: assertFailed(), expectsOutputToContain('SUPER_ADMIN_PHONE')
```

- [ ] **Étape 6 : les lancer**

Run: `php artisan test tests/Feature/V1 tests/Feature/SuperAdminTest.php`
Expected: FAIL (routes absentes).

- [ ] **Étape 7 : écrire les SMS, les codes, la session, le rôle et la commande**

- `CodesConnexion::demander` : compte bloqué → 403 ; dernier code de ce numéro créé il y a moins de 60 s → 429 `trop_tot` ; 5 codes déjà créés dans les dernières 24 heures → 429 `trop_de_codes` ; limite par IP avec `RateLimiter` (clé `code-ip:{ip}`, 1 heure) → 429 `trop_de_demandes`. Code : `random_int` sur 6 chiffres ; on garde `hash_hmac('sha256', "$telephone|$code", config('app.key'))`.
- `CodesConnexion::verifier` : dernier code non consommé et non expiré du numéro, sinon `code_expire` ; 5 essais atteints → `trop_d_essais` ; code faux → essais + 1, `code_invalide` avec `attempts_left` ; code juste pour un numéro sans compte et sans noms → `noms_requis`, sans consommer le code ni compter d'essai ; sinon consommer, créer ou retrouver le compte, refuser un compte bloqué (403), remplir `phone_verified_at`.
- `SessionCookie::ouvrir` : `createToken('web')`, cookie `auth_token` de 43 200 minutes, chemin `/`, domaine `config('session.domain')`, `secure` selon `config('session.secure')`, HttpOnly, SameSite `lax`. Le cookie n'est pas chiffré : le groupe `api` n'a pas `EncryptCookies`, et `SetAuthorizationFromCookie` le lit tel quel.
- `LogSmsSender` écrit `SMS à {numéro} : {texte}` avec `Log::info`. Le pilote d'un vrai fournisseur viendra quand l'équipe aura son compte (conception, partie 7).

- [ ] **Étape 8 : vérifier**

Run: `php artisan test`
Expected: PASS.

- [ ] **Étape 9 : commit**

```bash
git add -A && git commit -m "Connexion par téléphone et code SMS, rôles, premier super admin"
```

### Tâche 7 : Prix et références

**Fichiers :**
- Créer : `app/Services/Annonces/{CalculPrix,GenerateurReference}.php`, `tests/Unit/CalculPrixTest.php`, `tests/Feature/GenerateurReferenceTest.php`

**Interfaces :**
- Produit :
  - `CalculPrix::entree(int $prixMois, int $avanceMois, int $cautionMois, ?int $commission): array{advance: int, deposit: int, commission: int, total: int}` ;
  - `CalculPrix::coutNuits(int $nuits, int $prixNuit, ?int $prixSemaine): int` : `floor(n / 7) × semaine + min((n mod 7) × nuit, semaine)`, ou `n × nuit` sans prix à la semaine ;
  - `CalculPrix::sejour(Annonce $a, CarbonInterface $arrivee, CarbonInterface $depart): ?array{nights: int, nights_cost: int, deposit: int, total: int}` : `null` sans prix par nuit, si le départ n'est pas après l'arrivée, ou au-delà de 90 nuits ;
  - `GenerateurReference::nouvelle(): string` : `BN-` suivi d'un nombre tiré au hasard entre 1000 et 9999 et absent de la base ; après 20 tirages déjà pris, 5 chiffres, et ainsi de suite. Le tirage passe par une méthode protégée `tirer(int $chiffres): int`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// tests/Unit/CalculPrixTest.php
public function test_total_a_l_entree_de_la_maquette(): void
{
    $this->assertSame(['advance' => 50000, 'deposit' => 25000, 'commission' => 25000, 'total' => 100000],
        (new CalculPrix)->entree(25000, 2, 1, 25000));
}
public function test_total_sans_commission(): void
{
    $this->assertSame(160000, (new CalculPrix)->entree(40000, 3, 1, null)['total']);
}
public function test_cout_des_nuits(): void
{
    $p = new CalculPrix;
    $this->assertSame(45000, $p->coutNuits(3, 15000, null));
    $this->assertSame(105000, $p->coutNuits(8, 15000, 90000));
    $this->assertSame(180000, $p->coutNuits(14, 15000, 90000));
    $this->assertSame(80000, $p->coutNuits(6, 15000, 80000));
}
public function test_sejour(): void
{
    $a = (new Annonce)->forceFill(['price_night' => 15000, 'price_week' => null, 'stay_deposit' => 10000]);
    $this->assertSame(['nights' => 3, 'nights_cost' => 45000, 'deposit' => 10000, 'total' => 55000],
        (new CalculPrix)->sejour($a, CarbonImmutable::parse('2027-01-08'), CarbonImmutable::parse('2027-01-11')));
    $this->assertNull((new CalculPrix)->sejour($a, CarbonImmutable::parse('2027-01-11'), CarbonImmutable::parse('2027-01-08')));
    $this->assertNull((new CalculPrix)->sejour($a, CarbonImmutable::parse('2027-01-01'), CarbonImmutable::parse('2027-04-02')));
}

// tests/Feature/GenerateurReferenceTest.php (RefreshDatabase)
public function test_format_et_unicite(): void
{
    $refs = collect(range(1, 200))->map(fn () => tap(app(GenerateurReference::class)->nouvelle(),
        fn ($r) => Annonce::factory()->create(['reference' => $r])));
    $refs->each(fn ($r) => $this->assertMatchesRegularExpression('/^BN-\d{4}$/', $r));
    $this->assertSame(200, $refs->unique()->count());
}
public function test_passe_a_cinq_chiffres_quand_quatre_ne_suffisent_plus(): void
{
    Annonce::factory()->create(['reference' => 'BN-2317']);
    $gen = new class extends GenerateurReference {
        protected function tirer(int $chiffres): int { return $chiffres === 4 ? 2317 : 48213; }
    };
    $this->assertSame('BN-48213', $gen->nouvelle());
}
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Unit/CalculPrixTest.php tests/Feature/GenerateurReferenceTest.php`
Expected: FAIL (classes introuvables).

- [ ] **Étape 3 : écrire `CalculPrix` et `GenerateurReference`**

- [ ] **Étape 4 : vérifier**

Run: même commande. Expected: PASS.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Calcul du vrai prix et références BN-"
```

### Tâche 8 : Photos

**Fichiers :**
- Créer : `app/Services/Photos/{StockagePhotos,StockageDisques,Retouche,ResultatRetouche}.php`, `app/Jobs/TraiterPhoto.php`, `app/Http/Controllers/V1/PhotoController.php`, `app/Http/Requests/V1/EnvoyerPhotoRequest.php`, `app/Http/Resources/PhotoResource.php`, `tests/Fixtures/generer_photo_gps.py`, `tests/Fixtures/photo-gps.jpg`, `tests/Unit/RetoucheTest.php`, `tests/Feature/V1/PhotoTest.php`
- Modifier : `app/Models/Photo.php`, `app/Providers/AppServiceProvider.php` (liaison `StockagePhotos`), `app/Providers/RouteServiceProvider.php` (limiteur `photos`), `routes/api.php`

**Interfaces :**
- Consomme : `config('bailleurnet.photos')` (tâche 6), `Photo` (tâche 4).
- Produit :
  - `StockagePhotos` : `ecrire(string $chemin, string $contenu, bool $public): void`, `lire(string $chemin, bool $public): string`, `url(string $chemin): string`, `supprimerDossier(string $dossier): void`. `StockageDisques` écrit sur le disque `public` ou `local`. Rangement : envoi brut `uploads/{token}` (privé, effacé après traitement), origine `photos/{token}/origine.jpg` (privée), tailles `photos/{token}/{largeur}.webp` (publiques) ;
  - `Retouche::traiter(string $contenu): ResultatRetouche`, avec `ResultatRetouche` (lecture seule) : `string $origineJpeg`, `array $webp` (largeur => contenu), `int $largeur`, `int $hauteur`, `string $couleur` (`#rrggbb`) ;
  - `TraiterPhoto` (`new TraiterPhoto(int $photoId)`) : remplit `width`, `height`, `color`, `sizes`, statut `prete` ; statut `echec` si l'image ne se décode pas ;
  - `Photo::urls(): array` (liste de `{w, url}`) ; scope `Photo::orphelines()` (sans annonce, créées il y a plus de 24 heures) ;
  - `PhotoResource` : `{token, status, width, height, color, sizes}` ;
  - routes `POST v1/photos` (limite `photos`) et `GET v1/photos/{token}`.

- [ ] **Étape 1 : créer la photo d'essai, avec position GPS et orientation**

```python
# tests/Fixtures/generer_photo_gps.py
from PIL import Image
img = Image.new("RGB", (1200, 900), (23, 114, 69))
exif = Image.Exif()
exif[0x0112] = 6  # Orientation : à tourner de 90°
exif[0x8825] = {1: "N", 2: (3.0, 52.0, 12.0), 3: "E", 4: (11.0, 30.0, 5.0)}  # GPS
img.save("tests/Fixtures/photo-gps.jpg", exif=exif, quality=90)
```
Run: `python3 -I tests/Fixtures/generer_photo_gps.py && php -r '$e = exif_read_data("tests/Fixtures/photo-gps.jpg"); var_dump(isset($e["GPSLatitude"]), $e["Orientation"]);'`
Expected: `bool(true)` puis `int(6)`.

- [ ] **Étape 2 : écrire les tests qui échouent**

```php
// tests/Unit/RetoucheTest.php (TestCase de Laravel, sans base)
public function test_retire_le_gps_et_redresse(): void
{
    $r = app(Retouche::class)->traiter(file_get_contents(base_path('tests/Fixtures/photo-gps.jpg')));
    $this->assertSame([900, 1200], [$r->largeur, $r->hauteur]);
    $fichier = tempnam(sys_get_temp_dir(), 'bn');
    file_put_contents($fichier, $r->origineJpeg);
    $this->assertArrayNotHasKey('GPSLatitude', @exif_read_data($fichier) ?: []);
    $this->assertSame([400, 800], array_keys($r->webp));
    $this->assertSame(400, imagesx(imagecreatefromstring($r->webp[400])));
    $this->assertMatchesRegularExpression('/^#[0-9a-f]{6}$/', $r->couleur);
}
public function test_l_origine_ne_depasse_pas_2560_px(): void
{
    ob_start(); imagejpeg(imagecreatetruecolor(4000, 3000)); $grande = ob_get_clean();
    $r = app(Retouche::class)->traiter($grande);
    $this->assertSame([2560, 1920], [$r->largeur, $r->hauteur]);
    $this->assertSame([400, 800, 1600], array_keys($r->webp));
}

// tests/Feature/V1/PhotoTest.php (RefreshDatabase ; Storage::fake('public') et Storage::fake('local'))
test_envoyer_une_photo_sans_compte: UploadedFile::fake()->createWithContent('p.jpg', fixture)
    → 201, token de 32 caractères, status 'prete', sizes [400, 800] ; photos/{token}/400.webp sur le disque public ;
    photos/{token}/origine.jpg sur le disque local ; uploads/{token} effacé
test_photo_trop_petite: image GD de 300 × 300 → 422, erreur sur photo
test_type_refuse: UploadedFile::fake()->create('doc.pdf', 10, 'application/pdf') → 422
test_trop_lourde: fichier de 10 241 Ko → 422
test_statut_d_une_photo: GET /api/v1/photos/{token} → 200 même ressource ; jeton inconnu → 404
test_traitement_en_file: Queue::fake() → 201, status 'en_cours' ; Queue::assertPushed(TraiterPhoto::class)
test_image_illisible: photo en_cours avec un envoi brut corrompu ; (new TraiterPhoto($id))->handle(...) → status 'echec'
test_limite_par_ip: config(['bailleurnet.limites.photos_par_heure' => 3]) → 4e envoi : 429 'trop_de_demandes', retry_after présent
```

- [ ] **Étape 3 : les lancer**

Run: `php artisan test tests/Unit/RetoucheTest.php tests/Feature/V1/PhotoTest.php`
Expected: FAIL (classes introuvables).

- [ ] **Étape 4 : écrire le stockage, la retouche, la tâche de file et la route**

`Retouche::traiter` : décoder avec `imagecreatefromstring` ; pour un JPEG, lire `Orientation` avec `exif_read_data` et appliquer `imagerotate` ou `imageflip` (valeurs 2 à 8) ; poser un PNG transparent sur fond blanc ; ramener le plus grand côté à 2560 px au plus avec `imagecopyresampled` ; origine en JPEG qualité 85 ; une WebP qualité 75 pour chaque largeur 400, 800 et 1600 qui ne dépasse pas la largeur de l'image ; couleur = image réduite à 1 × 1 px. GD réencode tout et ne garde aucune métadonnée. Validation de l'envoi : `mimes:jpeg,png,webp`, `max:10240`, `dimensions:min_width=400`. Le contrôleur relit la photo après l'avoir placée dans la file : en test, la file est synchrone et la réponse dit déjà `prete`.

- [ ] **Étape 5 : vérifier**

Run: `php artisan test` puis `php artisan storage:link`
Expected: PASS ; le lien `public/storage` existe.

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Photos : envoi sans compte, redressement, WebP, métadonnées retirées"
```

### Tâche 9 : Annonces du bailleur

**Fichiers :**
- Créer : `app/Http/Requests/V1/AnnonceRequest.php`, `app/Services/Annonces/{PublicationAnnonce,CycleAnnonce}.php`, `app/Http/Controllers/V1/Bailleur/AnnonceController.php`, `app/Http/Resources/AnnonceBailleurResource.php`, `tests/Feature/V1/Bailleur/{CreerAnnonceTest,MesAnnoncesTest,ModifierAnnonceTest,CycleAnnonceTest}.php`
- Modifier : `routes/api.php`

**Interfaces :**
- Consomme : `CalculPrix`, `GenerateurReference` (tâche 7) ; `Photo`, `PhotoResource` (tâche 8) ; `ErreurApi`, `TelephoneValide`, `Telephone` (tâche 6).
- Produit :
  - `AnnonceRequest::regles(bool $creation): array`, réutilisée pour valider la version complète après fusion ;
  - `PublicationAnnonce::creer(User $u, array $donnees): Annonce` ; `modifier(Annonce $a, array $donnees): Annonce` ; `version(Annonce $a): array` (valeurs en ligne, avec les modifications en attente par-dessus) ; `appliquerModifications(Annonce $a): void` et `abandonnerModifications(Annonce $a): void` (utilisées à la tâche 14) ;
  - `CycleAnnonce` : `libre(Annonce $a): void`, `louee(Annonce $a): void`, `retirer(Annonce $a, ?User $equipe = null, ?string $texte = null): void`, `renvoyer(Annonce $a): void`. Les tâches 13 et 14 y ajoutent `masquer`, `remettre`, `accepter` et `refuser` ;
  - `AnnonceBailleurResource` (forme du contrat) ;
  - routes `GET|POST v1/bailleur/annonces`, `GET|PATCH v1/bailleur/annonces/{ref}`, `POST v1/bailleur/annonces/{ref}/{libre|louee|retirer|renvoyer}`, toutes sous `auth:sanctum`. Une annonce d'un autre compte donne 404.

Champs et règles :

| Champ | Règle |
|---|---|
| `publisher` | requis, `proprietaire` ou `agent` |
| `furnished` | requis, booléen |
| `type` | requis, `chambre`, `studio`, `appartement` ou `maison` |
| `quartier` | requis, slug d'un quartier actif d'une ville active |
| `landmark` | facultatif, 120 caractères au plus |
| `photos` | requis, de 1 à 12 jetons distincts de 32 caractères, dans l'ordre (le premier est la couverture) |
| `price_month` | 5 000 à 5 000 000 ; requis pour un logement non meublé ; un meublé a `price_month`, `price_night` ou les deux |
| `advance_months`, `deposit_months` | requis avec `price_month` (0 à 24 et 0 à 12), interdits sans lui |
| `agent_commission` | 0 à 5 000 000 ; requis pour un agent qui a un `price_month`, interdit pour un propriétaire |
| `price_night` | 2 000 à 500 000 ; interdit pour un logement non meublé |
| `price_week` | interdit sans `price_night` ; entre `price_night` et 7 fois `price_night` |
| `stay_deposit` | interdit sans `price_night` ; 0 à 1 000 000 |
| `equipments` | liste de codes d'équipements existants |
| `title` | requis, 5 à 90 caractères ; `slug` = `Str::slug(title)` |
| `description` | requis, 20 à 3 000 caractères |
| `whatsapp_phone` | facultatif, mobile camerounais ; par défaut, le numéro du compte |
| `call_phone` | facultatif, numéro camerounais ; par défaut, le numéro du compte |
| `consent` | requis à la création (`accepted`) ; remplit `contact_consent_at` |

Règles de cycle :
- Création : catégorie `meuble` ou `logement` selon `furnished` ; statut `en_attente`, `submitted_at` à maintenant ; photos rattachées dans l'ordre (`position` 0 à n−1). Un jeton inconnu ou déjà rattaché à une autre annonce donne 422 `photos_introuvables`, avec la liste `tokens`.
- `PATCH` : les champs envoyés sont fusionnés avec la version proposée, puis la version complète est validée avec les mêmes règles (sans `consent`). En attente ou refusée : tout s'applique tout de suite. En ligne, masquée ou louée : `equipments` s'applique tout de suite ; les autres champs vont dans `pending_changes`, la version en ligne reste visible et `pending_since` est rempli s'il était vide. Une valeur égale à la valeur en ligne sort de `pending_changes` ; s'il ne reste rien, `pending_changes` et `pending_since` sont vidés. Un envoi sur une annonce en ligne, masquée ou louée efface le refus de modifications précédent. Pour les photos en attente, `pending_changes.photos` garde la liste ordonnée des jetons ; les nouvelles photos sont rattachées avec `position` nulle. Retirée : 409 `annonce_retiree`.
- Tous les champs sauf `equipments` passent donc par la relecture. C'est plus large que la conception (prix, photos, titre, description), parce qu'un numéro changé après l'acceptation est un risque d'arnaque. Choix à confirmer par l'équipe.
- `libre` : en ligne, masquée pour disponibilité ou louée → en ligne ; `confirmed_at` à maintenant ; `reminder_sent_at`, `confirm_token` et `confirm_token_expires_at` vidés ; `freshness_at` à maintenant seulement s'il date de plus de 7 jours, pour qu'on ne puisse pas remonter en tête chaque jour. Masquée par l'équipe → 409 `masquee_par_equipe` ; autre état → 409 `action_impossible`.
- `louee` : en ligne ou masquée pour disponibilité → louée. Masquée par l'équipe → 409 `masquee_par_equipe`.
- `retirer` : tout état sauf retirée → retirée ; `pending_changes` vidé. `renvoyer` : refusée → en attente, `submitted_at` à maintenant, refus effacé ; autre état → 409 `action_impossible`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// Créer : photos prêtes envoyées par POST /api/v1/photos (ou Photo::factory()->prete()), Sanctum::actingAs($bailleur)
test_creer_une_annonce_au_mois: agent, chambre, melen, 25 000, avance 2, caution 1, commission 25 000, 3 photos
    → 201 ; status 'en_attente' ; reference /^BN-\d{4,}$/ ; entry.total 100000 ; photos dans l'ordre envoyé ; furnished false
test_creer_un_meuble_a_la_nuit: price_night 15000, price_week 90000, stay_deposit 10000 → 201, furnished true
test_un_logement_non_meuble_n_a_pas_de_prix_par_nuit: 422, erreur sur price_night
test_un_agent_indique_sa_commission: agent avec price_month sans agent_commission → 422
test_un_proprietaire_n_a_pas_de_commission: 422, erreur sur agent_commission
test_de_1_a_12_photos: 0 → 422 ; 13 → 422
test_photo_d_une_autre_annonce: 422 'photos_introuvables', tokens contient le jeton
test_envoyer_avec_des_photos_encore_en_traitement: photos en_cours → 201                       // Review Focus 5
test_numeros_par_defaut_ceux_du_compte: whatsapp_phone et call_phone = phone du compte
test_whatsapp_doit_etre_un_mobile: '222 23 45 67' → 422
test_accord_obligatoire: consent absent → 422
test_sans_session: 401

// Mes annonces
test_mes_annonces_sans_les_retirees: 3 annonces dont 1 retirée → 2 ; counters {views, whatsapp, calls}
test_voir_mon_annonce: 200 ; celle d'un autre → 404

// Modifier
test_modifier_une_annonce_en_attente_s_applique: PATCH price_month 30000 → price_month 30000, pending null
test_modifier_une_annonce_en_ligne_garde_l_ancienne_version: PATCH price_month 30000, equipments ['wifi']
    → pending.fields ['price_month'] ; GET /api/v1/annonces/{ref} montre encore 25 000 et déjà le wifi
test_les_nouvelles_photos_attendent_la_relecture: PATCH photos [nouveau, ancien1] → le public garde les anciennes photos
test_modifier_une_annonce_retiree: 409 'annonce_retiree'
test_la_version_fusionnee_est_validee: annonce non meublée, PATCH price_night 10000 → 422

// Cycle
test_toujours_libre: en ligne → confirmed_at maintenant ; masquée (disponibilite) → en_ligne
test_toujours_libre_ne_remet_pas_une_annonce_masquee_par_l_equipe: 409 'masquee_par_equipe', statut inchangé   // Review Focus 4
test_c_est_loue_ne_contourne_pas_le_masquage: masquée (equipe) → louee : 409 ; statut inchangé                // Review Focus 4
test_louee_puis_toujours_libre: louee → en_ligne
test_remonter_en_tete_au_plus_une_fois_par_semaine: freshness_at d'il y a 3 jours inchangé ; d'il y a 8 jours → maintenant
test_retirer: → retiree, pending null
test_renvoyer_une_annonce_refusee: → en_attente, refusal null ; une annonce en ligne → 409 'action_impossible'
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/Bailleur`
Expected: FAIL (routes absentes).

- [ ] **Étape 3 : écrire la validation, `PublicationAnnonce`, `CycleAnnonce`, le contrôleur et la ressource**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test`
Expected: PASS.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Annonces du bailleur : publier, modifier, confirmer, louée, retirer"
```

### Tâche 10 : API publique de lecture

**Fichiers :**
- Créer : `app/Services/Recherche/{RechercheAnnonces,StatsQuartiers}.php`, `app/Console/Commands/CalculerStatsQuartiers.php`, `app/Http/Controllers/V1/{VilleController,QuartierController,EquipementController,AnnonceController,ContactController,PlanDuSiteController}.php`, `app/Http/Requests/V1/RechercheRequest.php`, `app/Http/Resources/{AnnonceCarteResource,AnnonceFicheResource,QuartierResource}.php`, `database/seeders/DemoSeeder.php`, `tests/Feature/V1/Public/{VillesQuartiersTest,ListeAnnoncesTest,FicheTest,ContactVueTest,PlanDuSiteTest}.php`, `tests/Feature/StatsQuartiersTest.php`
- Modifier : `routes/api.php`, `app/Providers/RouteServiceProvider.php` (limiteurs `contact` et `vue`), `app/Console/Kernel.php` (`quartiers:stats` tous les quarts d'heure), `database/seeders/DatabaseSeeder.php` (`DemoSeeder` en local seulement)

**Interfaces :**
- Consomme : `CalculPrix` (tâche 7), `Photo::urls()` (tâche 8), `Quartier::zoneIds()` et `prochesIds()` (tâche 4).
- Produit :
  - `RechercheAnnonces::filtrer(array $filtres): Builder` ; clés : `ville`, `periode`, `quartier` (slugs), `type`, `meuble`, `min`, `max`, `equipements` ;
  - `RechercheAnnonces::onglets(array $filtres): array{mois: int, nuit: int}` (réutilisée par « comprendre ») ;
  - `RechercheAnnonces::voisins(array $filtres, int $max = 6): ?array` et `sansFiltre(array $filtres): array` (pour une recherche vide) ;
  - `RechercheAnnonces::similaires(Annonce $a, string $periode, int $max = 6): Collection` ;
  - `StatsQuartiers::recalculer(Ville $v): void` et la commande `quartiers:stats` ;
  - `AnnonceCarteResource`, `AnnonceFicheResource`, `QuartierResource` (formes du contrat) ;
  - routes publiques du contrat : `villes`, `quartiers`, `equipements`, `annonces`, `annonces/lot`, `annonces/{ref}`, `similaires`, `vue`, `contact`, `plan-du-site`, avec `cache.headers:public;max_age=60;etag` sur les GET.

Règles :
- Liste : seulement `en_ligne` ; triée par `freshness_at` puis `id`, du plus récent au plus ancien. `periode=mois` : `price_month` non nul ; `nuit` : `price_night` non nul. `min` et `max` portent sur le prix de l'onglet. `equipements` : tous ceux demandés. Un slug de quartier ou un code d'équipement inconnu est ignoré, pour que les vieux liens partagés marchent ; toute autre valeur invalide donne 422. Les dates ne filtrent pas.
- Recherche vide : si un quartier est filtré, `meta.neighbors` donne les quartiers proches (`prochesIds()`, hors de la zone filtrée) et jusqu'à 6 annonces qui y répondent aux autres filtres ; `meta.without_filter` donne, pour chaque filtre présent (`type`, `meuble`, `quartier`, `min`, `max`, `equipements`), le nombre d'annonces sans ce seul filtre. Les deux valent `null` quand il y a des résultats.
- Similaires : même onglet, prix à 30 % près, sans l'annonce elle-même ; d'abord le même quartier, puis, s'il y en a moins de 3, les quartiers proches ; 6 au plus, les plus récentes d'abord dans chaque groupe.
- Statistiques : pour chaque quartier de la carte, sur ses annonces en ligne et celles de ses quartiers rattachés, le nombre et la médiane par onglet. Médiane d'un nombre pair de prix = moyenne des deux du milieu ; arrondie au millier le plus proche ; `null` sous 5 annonces. Un quartier rattaché garde des statistiques nulles.
- Vue : comptée une fois par IP et par annonce toutes les 6 heures (`Cache::add` sur `vue:` suivi de `sha1(ip|id)`, l'IP n'est pas gardée en base), et jamais pour le propriétaire connecté, reconnu par `auth('sanctum')->user()` (la route reste publique).
- Contact : renvoie `whatsapp_phone` ou `call_phone`, ajoute 1 à `whatsapp_count` ou `call_count` et crée une ligne `contacts`.
- `DemoSeeder` (local seulement) : un compte au prénom « Démo » et au nom « BailleurNet » (`+237600000001`) et 30 annonces en ligne dont le titre commence par « [Démo] », sur les 13 quartiers de la carte et 5 quartiers rattachés : 18 au mois, 12 à la nuit, dont 4 aux deux tarifs, et au moins 5 au mois à Melen pour voir une médiane. Chacune a 3 photos dessinées avec GD (dégradé vert et référence écrite), passées par `Retouche`. Le seeder lance ensuite `quartiers:stats`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// VillesQuartiersTest
test_villes_actives: data = [{slug: 'yaounde', name: 'Yaoundé', has_map: true}]
test_quartiers_et_statistiques: 4 annonces au mois à Melen (20 000, 25 000, 30 000, 35 000) puis quartiers:stats
    → melen.stats.mois {count: 4, median: null} ; obili.stats null, obili.parent 'melen' ;
    une 5e à Obili (40 000) puis quartiers:stats → melen.stats.mois {count: 5, median: 30000}
test_detail_d_un_quartier: neighbors de melen = ngoa-ekelle, centre-ville, tsinga ; ville inconnue → 404
test_equipements: 12 codes avec label_fr et label_en
// StatsQuartiersTest
test_mediane_d_un_nombre_pair_arrondie_au_millier: 20, 25, 30, 35, 40, 45 mille → 33000

// ListeAnnoncesTest
test_seules_les_annonces_en_ligne_apparaissent: une annonce par état → seule celle en ligne
test_un_meuble_aux_deux_tarifs_est_dans_les_deux_onglets: meta.tabs {mois: 1, nuit: 1}
test_filtres: type, meuble, min, max (sur le prix de l'onglet), equipements (tous requis)
test_un_quartier_de_la_carte_comprend_ses_rattaches: quartier=melen trouve l'annonce d'Obili ; quartier=obili ne trouve pas celle de Melen
test_ordre_par_fraicheur: confirmée hier avant publiée il y a 3 jours
test_recherche_vide_propose_voisins_et_filtres_a_retirer: quartier=melen&max=10000 sans résultat,
    une annonce à 9 000 à Ngoa-Ekellé → meta.neighbors.data[0] est celle-ci ; meta.without_filter.max ≥ 1
test_total_du_sejour_avec_dates: aLaNuit(), arrivee 2027-01-08, depart 2027-01-16 → stay {nights: 8, total: 115000}
test_la_carte_d_un_agent_montre_sa_commission: agent() → commission 25000, entry_total 100000 ;
    annonce d'un propriétaire → commission null ; agent aLaNuit() sans prix au mois → commission null
test_slug_inconnu_ignore_et_type_invalide_refuse: quartier=nulle-part → 200 ; type=chateau → 422
test_lot_des_favoris: refs [A en ligne, B retirée, C en ligne] → [A, C] dans cet ordre
test_cache_public: Cache-Control contient 'public' et 'max-age=60'

// FicheTest
test_fiche_complete: champs de la Fiche ; entry.total 100000 pour l'annonce de la maquette ; publisher_info {first_name, initial}
test_la_fiche_ne_contient_aucun_numero: assertStringNotContainsString('699123456', $reponse->getContent())
test_la_fiche_ne_montre_que_les_photos_pretes: 2 prêtes et 1 en_cours → 2 photos                         // Review Focus 5
test_fiche_d_une_annonce_pas_en_ligne: 404
test_similaires: A (Melen, 25 000) ; B (Melen, 30 000) ; C (Melen, 40 000) ; D (Ngoa-Ekellé, 20 000) ; E (Melen, nuit)
    → similaires de A au mois : [B, D]

// ContactVueTest
test_vue_comptee_une_fois_en_6_heures: deux vues → views_count 1 ; $this->travel(361)->minutes() → 2
test_vue_du_proprietaire_non_comptee: Sanctum::actingAs($proprietaire) → views_count 0
test_contact_whatsapp: {channel: 'whatsapp'} → {channel, phone: '+237699123456'} ; whatsapp_count 1 ; une ligne contacts
test_contact_appel: renvoie call_phone ; call_count 1
test_vingt_visiteurs_derriere_la_meme_ip_obtiennent_le_numero: 20 annonces, même IP → 20 réponses 200     // Review Focus 1
test_limite_de_contact_par_ip: config(['bailleurnet.limites.contact_par_heure' => 2]) → 3e : 429

// PlanDuSiteTest
test_plan_du_site: tous les quartiers actifs ; seulement les annonces en ligne
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/Public tests/Feature/StatsQuartiersTest.php`
Expected: FAIL (routes absentes).

- [ ] **Étape 3 : écrire la recherche, les statistiques, les ressources, les contrôleurs et la démonstration**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test`, puis `php artisan migrate:fresh --seed` et, avec l'API lancée sur le port 8010, `curl -s 'http://localhost:8010/api/v1/annonces?periode=mois' | head -c 300`
Expected: tests verts ; des annonces « [Démo] » dans la réponse.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "API publique : quartiers, recherche, fiche, contact, plan du site"
```

### Tâche 11 : Comprendre la phrase, les règles et le corpus

**Fichiers :**
- Créer : `app/Services/Recherche/{Normaliseur,Lexique,Referentiel,FiltresCompris,LecteurPhrase}.php`, `tests/Fixtures/phrases.json`, `tests/Unit/Recherche/{LecteurPhraseTest,CorpusTest}.php`

**Interfaces :**
- Consomme : `database/data/yaounde.php` (tâche 5).
- Produit :
  - `Normaliseur::texte(string $texte): string` : minuscules, sans accents, apostrophes et traits d'union changés en espaces, espaces regroupées ;
  - `Referentiel::depuisBase(Ville $v): self` (mis en cache 10 minutes) et `Referentiel::depuisTableau(array $quartiers): self` (même forme que `yaounde.php`) ; `quartiers(): array` ;
  - `FiltresCompris` (lecture seule) : `?string $periode`, `?string $type`, `?bool $meuble`, `array $quartier`, `?int $min`, `?int $max`, `?string $arrivee`, `?string $depart`, `?int $nuits`, `array $equipements`, `string $nonCompris`, `bool $aCompleter` ; `toArray(): array` aux clés `periode, type, meuble, quartier, min, max, arrivee, depart, nuits, equipements, non_compris` ; `fusionner(FiltresCompris $ia): self` (tâche 12) ;
  - `LecteurPhrase::__construct(Referentiel $r)` ; `lire(string $phrase, CarbonInterface $aujourdhui): FiltresCompris`.

Méthode : travailler sur la suite des mots (forme d'origine et forme normalisée) et marquer ceux qui sont consommés, dans cet ordre :
1. dates et périodes : « du 8 au 11 janvier », « ce week-end », « demain », « pour 3 nuits », « par mois », « mensuel », « la nuit », « nuitée », « week-end », et leurs équivalents anglais. Une date ou un nombre de nuits implique `periode = nuit`. Une date sans année est la prochaine à venir. « Ce week-end » va du vendredi au dimanche ; un samedi, du jour même au lendemain ; un dimanche, du jour même au lundi ;
2. montants : « 40 000 », « 40000 », « 40k », « 40 mille », « 1 million », suivis ou non de f, fcfa, frs, francs, xaf. « Entre 20 et 30 000 » ou « de 20 à 30 mille » donne `min` et `max`, le premier nombre prenant les milliers du second. « Moins de », « max », « au plus », « pas plus de », « jusqu'à », « budget », « under », « below », « less than », « up to » donnent `max` ; « plus de », « au moins », « à partir de », « minimum », « over », « at least », « from » donnent `min`. Un montant seul est un `max`. Un nombre sous 1 000 sans k ni mille n'est pas un montant ;
3. nombre de pièces : « 2 chambres », « 3 pièces », « 2 bedrooms » sont consommés sans filtre, et « chambre » ne devient pas le type ;
4. quartiers : variantes et repères du référentiel, le plus long d'abord ; puis, pour un mot restant d'au moins 5 lettres, la variante la plus proche à une faute près (deux au-delà de 8 lettres) ;
5. types (chambre, room ; studio ; appartement, appart, appt, apartment, flat ; maison, villa, duplex, house), meublé (meublé, furnished ; « non meublé », unfurnished et vide donnent `false`) et équipements (clim, climatisé, ac, a/c → `climatisation` ; douche interne, private bathroom → `douche_interne` ; compteur → `compteur_individuel` ; groupe, générateur → `groupe_electrogene` ; télé, tv → `television` ; cuisine, kitchen → `cuisine_equipee` ; etc.) ;
6. `non_compris` : les mots d'origine restants, hors mots vides. `aCompleter` est vrai s'il reste un mot d'au moins 3 lettres qui n'est ni un mot vide ni un mot sans filtre (`Lexique::MOTS_SANS_FILTRE` : moderne, propre, joli, beau, spacieux, calme, neuf, simple, grand, petit, nice, clean, modern, new, cheap…).

Corpus : `tests/Fixtures/phrases.json`, une liste de `{"phrase": ..., "attendu": {...}}` ; `attendu` ne contient que les clés non vides de `toArray()`, sans `non_compris`. Date de référence : mercredi 6 janvier 2027, 10 h, Africa/Douala. Au moins 100 phrases, dont au moins 20 en anglais, 15 sans accents ou avec des fautes, 15 séjours avec des dates, 20 montants de formes variées, 10 repères, et 10 que des règles ne peuvent pas comprendre (elles comptent dans les 20 % d'échec permis). Le corpus s'écrit avant le lecteur. Ensuite, on ne change jamais une réponse attendue pour suivre le lecteur ; on ne fait qu'ajouter des phrases. Exemples :

```json
[
  {"phrase": "chambre moderne à Melen, moins de 40 000 par mois", "attendu": {"type": "chambre", "quartier": ["melen"], "max": 40000, "periode": "mois"}},
  {"phrase": "studio meublé vers poly du 8 au 11 janvier", "attendu": {"type": "studio", "meuble": true, "quartier": ["ngoa-ekelle"], "periode": "nuit", "arrivee": "2027-01-08", "depart": "2027-01-11", "nuits": 3}},
  {"phrase": "appart 2 chambres biyemassi entre 80 et 100 mille", "attendu": {"type": "appartement", "quartier": ["biyem-assi"], "min": 80000, "max": 100000}},
  {"phrase": "furnished room in Bastos under 15k per night this weekend", "attendu": {"type": "chambre", "meuble": true, "quartier": ["bastos"], "max": 15000, "periode": "nuit", "arrivee": "2027-01-08", "depart": "2027-01-10", "nuits": 2}},
  {"phrase": "maison avec forage et gardien a odza", "attendu": {"type": "maison", "quartier": ["odza"], "equipements": ["forage", "gardien"]}}
]
```

- [ ] **Étape 1 : écrire le corpus**

Les 100 phrases ou plus, comme ci-dessus.

- [ ] **Étape 2 : écrire les tests qui échouent**

```php
// tests/Unit/Recherche/LecteurPhraseTest.php : Carbon::setTestNow(CarbonImmutable::parse('2027-01-06 10:00', 'Africa/Douala')) ;
// lecteur construit avec Referentiel::depuisTableau(require base_path('database/data/yaounde.php'))
#[DataProvider('montants')] test_montants(string $phrase, ?int $min, ?int $max)
    // '40 000' → max 40000 ; '40000' ; '40k' ; '40 mille' ; 'entre 20 et 30 000' → 20000 et 30000 ;
    // 'moins de 40 000' ; 'à partir de 20 000' → min 20000 ; 'under 40k' ; '2 chambres' → aucun montant
#[DataProvider('dates')] test_dates(string $phrase, ?string $arrivee, ?string $depart, ?int $nuits)
    // 'du 8 au 11 janvier' → 2027-01-08, 2027-01-11, 3 ; 'ce week-end' → 2027-01-08, 2027-01-10, 2 ;
    // 'demain' → 2027-01-07, null, null ; 'pour 3 nuits' → null, null, 3 ; 'demain pour 3 nuits' → 2027-01-07, 2027-01-10, 3
test_variantes_et_reperes: 'MÉLEN', 'ngoa ekele', 'près de poly', 'carrefour bastos', 'biyemassi', 'mvog mbi' → le bon slug
test_une_faute_de_frappe: 'chambre a Melem' → quartier ['melen']
test_equipements: 'avec clim, forage et wifi' → ['climatisation', 'forage', 'wifi']
test_appart_deux_chambres: 'appart 2 chambres' → type 'appartement'
test_les_mots_sans_filtre_ne_demandent_pas_l_ia: 'chambre moderne à Melen' → non_compris 'moderne', aCompleter false
test_un_mot_inconnu_demande_l_ia: 'chambre à côté de la boulangerie Acropole' → aCompleter true

// tests/Unit/Recherche/CorpusTest.php
public function test_les_regles_comprennent_au_moins_80_pour_cent_du_corpus(): void
{
    // compare toArray() sans non_compris ni valeurs vides, listes triées, à attendu
    // assertGreaterThanOrEqual(100, count) ; assertGreaterThanOrEqual(0.80, $compris / $total),
    // avec en message la liste des phrases manquées
}
```

- [ ] **Étape 3 : les lancer**

Run: `php artisan test tests/Unit/Recherche`
Expected: FAIL (classes introuvables).

- [ ] **Étape 4 : écrire `Normaliseur`, `Lexique`, `Referentiel`, `FiltresCompris` et `LecteurPhrase`**

- [ ] **Étape 5 : vérifier**

Run: `php artisan test tests/Unit/Recherche`
Expected: PASS, avec au moins 80 % du corpus compris.

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Lecture des phrases par règles, corpus de 100 phrases"
```

### Tâche 12 : L'IA en secours, la route « comprendre » et le journal des phrases

**Fichiers :**
- Modifier : `app/Agent/AnthropicClient.php`, `config/agent.php` (modèle par défaut `claude-haiku-5-5`), `.env.example`, `.env` local (`ANTHROPIC_MODEL=claude-haiku-5-5`), `routes/api.php`, `app/Providers/RouteServiceProvider.php` (limiteur `comprendre`)
- Créer : `app/Services/Recherche/{LecteurIa,Comprehension}.php`, `app/Http/Controllers/V1/ComprendreController.php`, `app/Http/Requests/V1/ComprendreRequest.php`, `tests/Feature/V1/ComprendreTest.php`

**Interfaces :**
- Consomme : `LecteurPhrase`, `Referentiel`, `FiltresCompris` (tâche 11) ; `RechercheAnnonces::onglets()` (tâche 10) ; `Recherche` (tâche 4).
- Produit :
  - `AnthropicClient::messages(array $payload, ?float $delai = null): array` : `VERSION` passe à `'2026-10-21'` ; le délai (30 s par défaut, pour l'agent) s'applique à `Http::timeout()`, avec `connectTimeout(2)` ;
  - `LecteurIa::lire(string $phrase, Referentiel $r, CarbonInterface $aujourdhui): ?FiltresCompris`, `null` si l'IA n'est pas disponible. `LecteurIa` reçoit `AnthropicClient` lui-même : `LlmClientInterface::messages()` garde sa forme, sans délai ;
  - `Comprehension::comprendre(string $phrase, Ville $ville): array{filtres: FiltresCompris, source: string}` ;
  - route `POST v1/recherche/comprendre` (limite `comprendre`), réponse du contrat ; chaque appel crée une ligne `recherches`.

Requête envoyée (le client ajoute `model` depuis `config('agent.anthropic_model')`, ainsi que `x-api-key` et `anthropic-version: 2026-10-21`) :

```json
{
  "max_tokens": 2048,
  "system": "<consigne fixe, ci-dessous>",
  "messages": [{"role": "user", "content": "Date du jour : 2027-01-06\nRecherche : <phrase>"}],
  "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": "<schéma, ci-dessous>"}}
}
```
- Aucun `temperature`, `top_p` ni `top_k` : la version 2026-10-21 les refuse. Pas de bloc `thinking` : Haiku 5.5 décide seul, et l'effort `low` le garde court. Si les essais réels dépassent souvent 3 s, ajouter `"thinking": {"type": "disabled"}`, que Haiku 5.5 accepte à l'effort `low`.
- Consigne fixe : lire une recherche de logement à Yaoundé, en français ou en anglais ; renvoyer seulement les filtres exprimés, sans rien inventer ; un filtre absent vaut `null` ou une liste vide ; montants en FCFA ; `non_compris` reprend les mots non traduits en filtre. Suit la liste des quartiers : `slug : nom (variantes, repères)`.
- Schéma : objet à `additionalProperties: false`, toutes les clés requises ; `periode`, `type` et `meuble` en `anyOf` entre une énumération (ou un booléen) et `{"type": "null"}` ; `quartier` = liste d'une énumération des slugs du référentiel ; `min`, `max` et `nuits` = entier ou `null` ; `arrivee` et `depart` = chaîne au format `date` ou `null` ; `equipements` = liste d'une énumération des codes ; `non_compris` = chaîne.

Règles :
- On appelle l'IA seulement si `aCompleter` est vrai, si une clé est configurée et si le plafond du jour n'est pas atteint. Compteur : `Cache::add('recherche:ia:' . date du jour, 0, fin du jour)` puis `Cache::increment` avant l'appel ; au-delà de `ia_plafond_jour`, pas d'appel.
- Cache : clé `recherche:ia:phrase:` suivie de `sha1(Normaliseur::texte($phrase))`, valeur `{date, filtres}`, 30 jours. Si les filtres en cache contiennent des dates et que `date` n'est pas aujourd'hui, on refait l'appel.
- La réponse vaut `null` si : erreur HTTP ou de connexion, délai dépassé (3 s), `stop_reason` égal à `refusal` ou `max_tokens`, pas de bloc `text`, ou JSON illisible. Ensuite, chaque valeur est vérifiée et retirée si elle est fausse : slug inconnu ; montant hors de 1 000 à 10 000 000 ; `min` plus grand que `max` (les deux retirés) ; date invalide, passée, à plus d'un an, ou départ pas après l'arrivée ; `nuits` hors de 1 à 90 ; code d'équipement inconnu.
- Fusion (`FiltresCompris::fusionner`) : les valeurs des règles gagnent ; l'IA remplit les valeurs nulles ; les listes s'additionnent ; `non_compris` vient de l'IA. `source` vaut `regles+ia` si l'IA a répondu, `regles` sinon ; `used_ai` suit la même règle.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// tests/Feature/V1/ComprendreTest.php (RefreshDatabase ;
// config(['agent.anthropic_key' => 'cle-de-test', 'agent.anthropic_model' => 'claude-haiku-5-5']))
// réponse type de l'IA : ['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => json_encode($filtres)]]]
test_les_regles_suffisent_sans_appel: 'chambre à Melen moins de 40 000 par mois' → source 'regles' ; Http::assertNothingSent()
test_l_ia_complete_les_filtres: 'chambre à côté de la boulangerie Acropole', l'IA renvoie quartier ['mvog-mbi']
    → filters.quartier [{slug: 'mvog-mbi', name: 'Mvog-Mbi'}], source 'regles+ia' ; une ligne recherches avec used_ai true
test_la_requete_envoyee: Http::assertSent : URL https://api.anthropic.com/v1/messages, en-tête anthropic-version 2026-10-21,
    model 'claude-haiku-5-5', output_config.format.type 'json_schema', output_config.effort 'low', pas de clé temperature
test_un_quartier_inconnu_de_l_ia_est_ignore: l'IA renvoie ['nulle-part'] → quartier vide
test_ia_lente: Http::fake(fn () => throw new ConnectionException('Délai dépassé')) → 200, source 'regles'      // Review Focus 3
test_ia_en_refus: stop_reason 'refusal', content [] → 200, source 'regles'                                      // Review Focus 3
test_ia_json_invalide: texte 'pas du json' → 200, source 'regles'                                               // Review Focus 3
test_ia_en_erreur: statut 500 → 200, source 'regles'
test_sans_cle_pas_d_appel: clé vide → Http::assertNothingSent()
test_plafond_quotidien: config(['bailleurnet.recherche.ia_plafond_jour' => 2]) → 3 phrases différentes, 2 appels
test_cache_par_phrase_normalisee: 'Chambre près de la boulangerie ACROPOLE' puis 'chambre pres de la boulangerie acropole' → 1 appel
test_onglets_de_la_reponse: tabs {mois, nuit} selon les annonces en ligne
test_phrase_vide_ou_trop_longue: '' → 422 ; 301 caractères → 422
test_limite_par_ip: config(['bailleurnet.limites.comprendre_par_minute' => 2]) → 3e : 429
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/ComprendreTest.php`
Expected: FAIL (route absente).

- [ ] **Étape 3 : modifier le client, écrire `LecteurIa`, `Comprehension` et la route**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test`
Expected: PASS. Le test de l'agent reste ignoré : `messages()` garde sa forme pour lui.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Compréhension des phrases : IA en secours, mode dégradé, journal"
```

### Tâche 13 : Signalements et modération

**Fichiers :**
- Créer : `app/Services/Annonces/Journal.php`, `app/Http/Controllers/V1/SignalementController.php`, `app/Http/Controllers/V1/Equipe/{SignalementController,ModerationController}.php`, `app/Http/Requests/V1/SignalerRequest.php`, `app/Http/Resources/{SignalementResource,AnnonceEquipeResource}.php`, `tests/Feature/V1/SignalerTest.php`, `tests/Feature/V1/Equipe/{SignalementsTest,ModerationTest}.php`
- Modifier : `app/Services/Annonces/CycleAnnonce.php`, `routes/api.php`, `app/Providers/RouteServiceProvider.php` (limiteur `signalement`)

**Interfaces :**
- Consomme : `CycleAnnonce` et `PublicationAnnonce::version()` (tâche 9), `AnnonceBailleurResource` (tâche 9).
- Produit :
  - `Journal::noter(Annonce $a, User $par, Decision $d, ?string $code = null, ?string $texte = null): void` ;
  - `CycleAnnonce::masquer(Annonce $a, RaisonMasquage $r, ?User $equipe = null, ?string $texte = null): void` : depuis en ligne, louée ou masquée pour disponibilité ; `remettre(Annonce $a, User $equipe): void` : masquée par l'équipe → en ligne, `confirmed_at` à maintenant ; `retirer` note `retire` au journal quand `$equipe` est donné ;
  - `AnnonceEquipeResource` (forme du contrat) ;
  - routes `POST v1/annonces/{ref}/signalements` ; sous `auth:sanctum` et `role:admin,super_admin` : `GET v1/equipe/signalements`, `POST v1/equipe/annonces/{ref}/signalements/classer`, `POST v1/equipe/annonces/{ref}/{masquer|retirer|remettre}`.

Règles : on ne signale qu'une annonce en ligne ; `reason` vient de `MotifSignalement` ; `comment` fait 1 000 caractères au plus ; `phone` est facultatif et normalisé. La file regroupe les signalements ouverts par annonce : d'abord les annonces qui ont un signalement `frais_de_visite`, puis par date du plus ancien signalement ouvert. Classer passe tous les signalements ouverts de l'annonce à `classe` (`closed_by`, `closed_at`) et note `signalements_classes` au journal.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// SignalerTest
test_signaler: {reason: 'frais_de_visite', comment: 'On m\'a demandé 5 000', phone: '6 99 00 00 01'} → 201 ; reporter_phone '+237699000001'
test_signaler_une_annonce_pas_en_ligne: 404
test_motif_inconnu: 422
test_limite_par_ip: 6e signalement dans l'heure → 429

// SignalementsTest (Sanctum::actingAs(User::factory()->equipe()->create()))
test_les_frais_de_visite_passent_en_tete: A a un signalement 'autre' d'il y a 2 jours, B un 'frais_de_visite' d'aujourd'hui → [B, A]
test_classer: tous les signalements ouverts de l'annonce → 'classe' ; une ligne relectures 'signalements_classes'
test_un_annonceur_n_y_a_pas_acces: 403

// ModerationTest
test_masquer: en ligne → masquee, hidden_reason 'equipe' ; journal 'masque' avec le texte
test_retirer_par_l_equipe: → retiree ; journal 'retire'
test_remettre_en_ligne: masquée par l'équipe → en_ligne ; journal 'remis'
test_remettre_une_annonce_masquee_pour_disponibilite: 409 'action_impossible'
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/SignalerTest.php tests/Feature/V1/Equipe`
Expected: FAIL.

- [ ] **Étape 3 : écrire le journal, la modération, les signalements et les routes**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test`. Expected: PASS.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Signalements et modération par l'équipe"
```

### Tâche 14 : Relecture, utilisateurs, équipe et tableau

**Fichiers :**
- Créer : `app/Http/Controllers/V1/Equipe/{RelectureController,UtilisateurController,MembreController,TableauController}.php`, `app/Http/Requests/V1/{RefuserRequest,AjouterMembreRequest}.php`, `tests/Feature/V1/Equipe/{RelectureTest,UtilisateursTest,MembresTest,TableauTest}.php`
- Modifier : `app/Services/Annonces/CycleAnnonce.php`, `routes/api.php`

**Interfaces :**
- Consomme : `PublicationAnnonce::appliquerModifications()` et `abandonnerModifications()` (tâche 9), `Journal` et `AnnonceEquipeResource` (tâche 13), `Sms` et `MessagesSms` (tâche 6).
- Produit :
  - `CycleAnnonce::accepter(Annonce $a, User $equipe): void` et `refuser(Annonce $a, User $equipe, string $code, ?string $texte): void` ;
  - routes équipe : `relecture`, `motifs`, `annonces/{ref}`, `accepter`, `refuser`, `utilisateurs`, `bloquer`, `debloquer`, `tableau` ; sous `role:super_admin` : `membres` (GET, POST, DELETE).

Règles :
- File de relecture : les annonces en attente (par `submitted_at`) et celles qui ont des modifications en attente (par `pending_since`), mêlées, les plus anciennes d'abord, sans celles des comptes bloqués.
- Accepter une annonce en attente : toutes ses photos doivent être prêtes, sinon 409 `photos_en_traitement` (une en cours) ou `photo_en_echec` (une en échec). Ensuite : en ligne ; `published_at` (s'il est vide), `confirmed_at` et `freshness_at` à maintenant ; refus effacé ; journal `accepte` ; SMS `acceptee`.
- Accepter des modifications : mêmes contrôles sur les photos de `pending_changes.photos` ; puis `appliquerModifications` (le slug suit le titre ; les photos absentes de la liste sont effacées, fichiers compris) ; journal `modifications_acceptees` ; SMS `acceptee` en version modifications.
- Refuser : `reason` est un code de `bailleurnet.motifs_refus` ; `text` est requis pour `autre`, et fait 300 caractères au plus. Une annonce en attente devient refusée (`refusal_code`, `refusal_text`), journal `refuse`. Pour des modifications, `abandonnerModifications` efface les photos ajoutées non en ligne, le statut ne change pas, et le refus est gardé pour que le bailleur le voie ; journal `modifications_refusees`. Le SMS `refusee` (ou sa version modifications) donne le texte libre s'il y en a un, sinon le libellé du motif dans la langue du bailleur.
- Bloquer un annonceur : statut `bloque`, tous ses jetons supprimés ; ses annonces en ligne, louées ou masquées pour disponibilité passent masquées par l'équipe (`masquer`, texte « Compte bloqué »). Ses annonces en attente le restent mais sortent de la file : masquées, « Remettre en ligne » les publierait sans relecture. Tant que le compte est bloqué, `accepter` et `remettre` répondent 409 `compte_bloque`. Un membre de l'équipe ne peut pas être bloqué : 403 `action_interdite`. Débloquer remet le statut `actif` : les annonces en attente reviennent dans la file, les masquées attendent « Remettre en ligne ».
- Recherche d'utilisateurs : les chiffres de `telephone` sont cherchés dans le numéro ; 20 par page, les plus récents d'abord.
- Membres : `GET` liste les admins et les super admins ; `POST` crée le compte s'il n'existe pas (il se vérifiera à sa première connexion) ou promeut le compte existant au rôle `admin` ; `DELETE` le ramène au rôle `annonceur`. Ni soi-même ni un super admin ne peuvent être visés : 403 `action_interdite`.
- Tableau : annonces en ligne ; en attente (le nombre de la file de relecture) ; signalements ouverts ; contacts des 7 derniers jours.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// RelectureTest ($sms = $this->fauxSms() ; équipe connectée)
test_file_des_plus_anciennes_d_abord: A en attente depuis 3 jours, B modifiée depuis 2 jours, C en attente depuis 1 jour → [A, B, C]
test_voir_une_annonce_de_l_equipe: owner.phone présent ; live et history présents ; après un refus, history[0].by = {first_name, last_name} du membre
test_accepter: en_ligne ; published_at, confirmed_at, freshness_at remplis ; journal 'accepte' ;
    $sms->assertEnvoye($bailleur->phone, 'est en ligne')
test_accepter_attend_les_photos: une photo en_cours → 409 'photos_en_traitement' ; après le traitement → 200   // Review Focus 5
test_accepter_refuse_une_photo_en_echec: 409 'photo_en_echec'
test_accepter_des_modifications: prix et photos remplacés, photo retirée effacée du disque, slug mis à jour ; SMS 'vos modifications'
test_refuser: {reason: 'photos'} → refusee ; SMS contenant 'Les photos ne montrent pas bien le logement' ; journal 'refuse'
test_refuser_avec_un_texte: {reason: 'autre', text: 'Le quartier ne correspond pas'} → le SMS contient ce texte ; 'autre' sans texte → 422
test_refuser_des_modifications: version en ligne inchangée, photos ajoutées effacées, refusal visible du bailleur
test_motifs: 6 codes avec label_fr et label_en

// UtilisateursTest
test_recherche_par_numero: telephone=991234 trouve +237699123456
test_bloquer: statut bloque, jetons supprimés, annonces masquées par l'équipe ; GET /api/v1/moi avec l'ancien jeton → 401
test_bloquer_un_membre_de_l_equipe: 403 'action_interdite'
test_les_annonces_d_un_compte_bloque: son annonce en attente sort de la file et accepter → 409 'compte_bloque' ; remettre son annonce masquée → 409 'compte_bloque'
test_debloquer: statut actif ; les annonces restent masquées

// MembresTest
test_un_admin_n_y_a_pas_acces: 403
test_ajouter_un_membre: super admin, {phone: '6 99 00 00 02', first_name: 'Line', last_name: 'Abena'} → 201, role 'admin'
test_retirer_un_membre: → role 'annonceur' ; soi-même → 403 'action_interdite'
test_liste_des_membres: les admins et les super admins, sans les annonceurs
test_un_super_admin_reste_super_admin: POST ou DELETE sur un super admin → 403 'action_interdite'

// TableauTest
test_tableau: 2 en ligne, 1 en attente, 1 modifiée, 1 signalement ouvert, 3 contacts cette semaine et 1 il y a 8 jours
    → {en_ligne: 3, en_attente: 2, signalements_ouverts: 1, contacts_semaine: 3}
```
(L'annonce modifiée est en ligne : elle compte dans `en_ligne` et dans `en_attente`.)

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/V1/Equipe`
Expected: FAIL pour les nouveaux tests.

- [ ] **Étape 3 : écrire l'acceptation, le refus, les utilisateurs, les membres et le tableau**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test`. Expected: PASS.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Relecture, utilisateurs, membres de l'équipe et tableau"
```

### Tâche 15 : Disponibilité, lien de confirmation et tâches planifiées

**Fichiers :**
- Créer : `app/Services/Annonces/Disponibilite.php`, `app/Console/Commands/{VerifierDisponibilite,Menage}.php`, `app/Http/Controllers/V1/ConfirmationController.php`, `tests/Feature/DisponibiliteTest.php`, `tests/Feature/V1/ConfirmationTest.php`, `tests/Feature/MenageTest.php`, `tests/Feature/PlanificationTest.php`
- Modifier : `app/Console/Kernel.php`, `routes/api.php`, `app/Providers/RouteServiceProvider.php` (limiteur `confirmation`)

**Interfaces :**
- Consomme : `CycleAnnonce::libre()`, `louee()`, `masquer()` (tâches 9 et 13), `MessagesSms::rappel()` et `Sms` (tâche 6), `Photo::orphelines()` (tâche 8).
- Produit :
  - `Disponibilite::executer(): array{rappels: int, masquees: int}` ; `Disponibilite::lien(Annonce $a): string` = `frontend_url`, plus `/en` si la langue du bailleur est l'anglais, plus `/c/{confirm_token}` ;
  - commandes `annonces:disponibilite` et `bailleurnet:menage` ;
  - routes `GET` et `POST v1/confirmation/{token}`.

Règles :
- Les jours se comptent en dates du calendrier de Douala, par des requêtes (`whereDate`), jamais par `diffInDays`.
- Rappel (J14) : annonce en ligne dont la date de `confirmed_at` est au plus aujourd'hui moins 14 jours, sans rappel envoyé depuis cette confirmation. On crée `confirm_token` (8 caractères base62, unique), valable 7 jours ; on remplit `reminder_sent_at` ; on envoie le SMS `rappel` au numéro du compte.
- Masquage (J15) : annonce en ligne dont la date de `confirmed_at` est au plus aujourd'hui moins 15 jours, et dont le rappel a été envoyé un jour précédent. Elle devient masquée pour disponibilité. Si le rappel n'a jamais été envoyé (commande arrêtée la veille, par exemple), on l'envoie maintenant et on masque le lendemain.
- Lien : jeton inconnu → 404 `lien_inconnu` ; expiré → 410 `lien_expire`. `POST` avec `libre` ou `louee` appelle `CycleAnnonce`, avec les mêmes erreurs 409.
- Ménage : codes créés il y a plus d'un jour ; photos orphelines (fichiers compris) ; phrases de plus de 90 jours.
- Planification finale : `annonces:disponibilite` chaque jour à 09:00 ; `quartiers:stats` tous les quarts d'heure ; `bailleurnet:menage` chaque jour à 03:00 ; `sanctum:prune-expired --hours=24` chaque jour ; `ontology:sync` seulement si l'agent est actif. L'heure est celle de Douala (`app.timezone`).

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// DisponibiliteTest ($sms = $this->fauxSms())
test_rappel_au_14e_jour: confirmed_at 2027-01-01 10:00 ; travelTo 2027-01-15 09:00 ; executer()
    → SMS au bailleur contenant 'http://localhost:4200/c/' ; confirm_token de 8 caractères ; reminder_sent_at rempli
test_pas_de_rappel_avant: travelTo 2027-01-14 09:00 → aucun SMS
test_minuit_compte_en_heure_de_douala: confirmed_at 2027-01-02 00:30 à Douala (encore le 1er janvier en UTC) ;
    le 2027-01-15 à 09:00 → aucun rappel ; le 2027-01-16 à 09:00 → rappel
test_masquage_au_15e_jour_apres_le_rappel: rappel le 15, travelTo 2027-01-16 09:00 → masquee, hidden_reason 'disponibilite'
test_pas_de_masquage_sans_rappel_la_veille: aucun rappel envoyé, 2027-01-16 → rappel maintenant, encore en ligne ;
    le 2027-01-17 → masquée
test_un_lien_anglais: bailleur en anglais → lien 'http://localhost:4200/en/c/'

// ConfirmationTest
test_lire_le_lien: 200 {reference, title, type, quartier: {slug: 'melen', name: 'Melen'}, status}
test_lien_inconnu: 404 'lien_inconnu' ; test_lien_expire: travel 8 jours → 410 'lien_expire'
test_toujours_libre_par_le_lien: masquée pour disponibilité → en_ligne
test_louee_par_le_lien: → louee
test_le_lien_ne_remet_pas_une_annonce_masquee_par_l_equipe: 409 'masquee_par_equipe', statut inchangé        // Review Focus 4

// MenageTest
test_menage: un code de 2 jours, une photo orpheline de 25 h et ses fichiers, une phrase de 91 jours sont effacés ;
    un code d'une heure, une photo orpheline de 23 h et une phrase de 89 jours restent

// PlanificationTest
test_planification: dans app(Schedule::class)->events(), annonces:disponibilite à '0 9 * * *', quartiers:stats à '*/15 * * * *',
    bailleurnet:menage à '0 3 * * *', sanctum:prune-expired ; ni payments:check, ni annonces:expire, ni ontology:sync
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/DisponibiliteTest.php tests/Feature/V1/ConfirmationTest.php tests/Feature/MenageTest.php tests/Feature/PlanificationTest.php`
Expected: FAIL.

- [ ] **Étape 3 : écrire `Disponibilite`, les deux commandes, la route du lien et la planification**

- [ ] **Étape 4 : vérifier**

Run: `php artisan test && php artisan schedule:list`
Expected: PASS ; les quatre tâches et leurs horaires.

- [ ] **Étape 5 : commit**

```bash
git add -A && git commit -m "Rappel de disponibilité, lien de confirmation, ménage planifié"
```

### Tâche 16 : Hébergement et vérification finale

**Fichiers :**
- Réécrire : `Dockerfile`, `docker/nginx.conf`
- Créer : `docker/entrypoint.sh`, `docker-compose.prod.yml`, `config/trustedproxy.php`, `tests/Feature/ProxiesTest.php`, `tests/Feature/HotesTest.php`
- Modifier : `app/Http/Middleware/TrustHosts.php`, `config/bailleurnet.php`, `.env.example`, `.dockerignore`, `README.md` (parties « En local » et « Production »)

**Interfaces :**
- Produit :
  - image `api` : `php:8.3-fpm` avec GD (JPEG, WebP, FreeType), exif, pdo_mysql, mbstring, bcmath, pcntl, intl, zip, opcache ;
  - image `web` : `nginx:1.27-alpine`, avec `public/` et `docker/nginx.conf` ;
  - `docker-compose.prod.yml` : `mysql` (`mysql:8.4`), `api`, `worker` (`php artisan queue:work --tries=3 --max-time=3600`), `scheduler` (`php artisan schedule:work`), `web` (port 8080), `front` (image `${FRONT_IMAGE:-bailleurnet-front:latest}`, construite par le plan du front, port 4000) ;
  - `config('trustedproxy.proxies')` lu dans `TRUSTED_PROXIES` (`*` ou liste d'adresses et de plages séparées par des virgules), que le middleware `TrustProxies` de Laravel lit quand sa propriété `$proxies` est vide ;
  - `config('bailleurnet.hotes_internes')` : liste lue dans `HOTES_INTERNES` (noms séparés par des virgules, vide par défaut). `TrustHosts::hosts()` renvoie, en plus de `allSubdomainsOfApplicationUrl()`, le motif `'^'.preg_quote($nom).'$'` de chaque nom. Sans cela, hors local et hors tests, Laravel refuse l'hôte `web` (404 « Bad hostname »), et toutes les pages rendues par le front échoueraient.

Contenu :
- `Dockerfile` en plusieurs étapes : `vendor` (`composer:2`, `composer install --no-dev --no-scripts --prefer-dist`), cible `api`, cible `web`. `docker-php-ext-configure gd --with-jpeg --with-webp --with-freetype` avant `docker-php-ext-install`. `storage/` et `bootstrap/cache` appartiennent à `www-data`.
- `docker/entrypoint.sh` : `php artisan storage:link`, `config:cache`, `route:cache`, `event:cache`, puis `migrate --force` si `MIGRER=1`, puis `exec "$@"`.
- `docker/nginx.conf` : `client_max_body_size 12m` ; `/storage/` servi depuis `/var/www/storage/app/public/` avec `Cache-Control: public, max-age=2592000, immutable` (chaque fichier a un nom unique) ; gzip pour le JSON ; le reste vers `index.php`, passé à `api:9000` en FastCGI.
- Volumes : `mysql-data` ; `stockage` monté sur `/var/www/storage/app` dans `api`, `worker` et `scheduler`, et en lecture seule dans `web`.
- Réseau interne au sous-réseau fixe `172.28.0.0/16`, pour que `TRUSTED_PROXIES` puisse le nommer. Le service `front` reçoit `API_URL_INTERNE=http://web` : son serveur de rendu appelle l'API par ce réseau et transmet l'adresse du visiteur (plan du front). Le service `api` reçoit `HOTES_INTERNES=web`. Le README dit quoi mettre dans `TRUSTED_PROXIES` : ce sous-réseau, plus l'adresse du proxy de l'hébergeur s'il y en a un.
- `.env.example` complet : `FRONTEND_URL`, `SESSION_SECURE_COOKIE=true`, `SESSION_DOMAIN` vide (cookie limité au sous-domaine de l'API), `AGENT_ENABLED=false`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL=claude-haiku-5-5`, `SEARCH_AI_DAILY_LIMIT=500`, `SMS_DRIVER=log`, `SUPER_ADMIN_PHONE`, `OTP_MAX_PAR_IP=30`, `TRUSTED_PROXIES`, `HOTES_INTERNES` (vide ; le docker-compose le remplit), `QUEUE_CONNECTION=database`, `CACHE_DRIVER=database` (partagé entre les conteneurs, pour les limites), `LOG_CHANNEL=stderr`, `FILESYSTEM_DISK=local`. Aucune vraie valeur secrète.
- README, « En local » avec le nouveau front : `FRONTEND_URL=http://127.0.0.1:4200,http://localhost:4200` dans `.env`, et le front ouvert par `http://127.0.0.1:4200`. Le front et l'API doivent avoir le même hôte (ici `127.0.0.1`) pour que le cookie de session, en SameSite Lax, accompagne les requêtes ; en production, `bailleurnet.com` et `api.bailleurnet.com` sont du même site.

- [ ] **Étape 1 : écrire les tests qui échouent**

```php
// tests/Feature/ProxiesTest.php — route de test déclarée dans le test : GET /api/_test/ip, middleware 'api', renvoie ['ip' => $request->ip()]
test_l_ip_reelle_derriere_le_proxy: config(['trustedproxy.proxies' => '10.0.0.0/8']) ;
    withServerVariables(['REMOTE_ADDR' => '10.0.0.5', 'HTTP_X_FORWARDED_FOR' => '41.202.1.1']) → ip '41.202.1.1'      // Review Focus 1
test_un_proxy_inconnu_ne_choisit_pas_l_ip: sans réglage, même requête → ip '10.0.0.5'
test_deux_visiteurs_derriere_le_proxy_ont_chacun_leur_limite: limite de contact à 2 ; 2 contacts depuis 41.202.1.1,
    puis 1 depuis 41.202.1.2 → 200                                                                                   // Review Focus 1

// tests/Feature/HotesTest.php — le middleware n'applique pas les hôtes en tests : on les pose comme lui ; tearDown : Request::setTrustedHosts([])
// réglage commun : config(['app.url' => 'https://api.bailleurnet.com', 'bailleurnet.hotes_internes' => ['web']]) ;
//                  Request::setTrustedHosts(array_filter((new \App\Http\Middleware\TrustHosts($this->app))->hosts()))
test_le_nom_interne_du_serveur_de_rendu_est_accepte: Request::create('http://web/api/v1/sante')->getHost() === 'web' ;
    Request::create('https://api.bailleurnet.com/api/v1/sante')->getHost() === 'api.bailleurnet.com'
test_un_hote_inconnu_est_refuse: Request::create('http://pirate.example/api/v1/sante')->getHost()
    lève Symfony\Component\HttpFoundation\Exception\SuspiciousOperationException
```

- [ ] **Étape 2 : les lancer**

Run: `php artisan test tests/Feature/ProxiesTest.php tests/Feature/HotesTest.php`
Expected: FAIL sur le premier test de chaque fichier.

- [ ] **Étape 3 : écrire `config/trustedproxy.php`, les hôtes internes, les fichiers Docker et la documentation**

- [ ] **Étape 4 : vérifier les images**

Run:
```bash
docker build --target api -t bailleurnet-api .
docker run --rm bailleurnet-api php -r 'var_dump(gd_info()["JPEG Support"], gd_info()["WebP Support"]);'
docker build --target web -t bailleurnet-web .
docker compose -f docker-compose.prod.yml config --quiet
```
Expected: deux images construites ; `bool(true)` deux fois ; la commande `config` ne dit rien et sort sans erreur.

- [ ] **Étape 5 : vérification de bout en bout**

Run: `php artisan test`, puis `php artisan migrate:fresh --seed`, `php artisan route:list --path=api/v1` et `php artisan schedule:list`
Expected: tous les tests verts (l'agent ignoré) ; la base locale avec Yaoundé et la démonstration ; les routes du contrat, et seulement elles ; les quatre tâches planifiées.

- [ ] **Étape 6 : commit**

```bash
git add -A && git commit -m "Images Docker, proxies de confiance, hôtes internes, docker-compose de production"
```
