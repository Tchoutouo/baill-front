# BailleurNet, projet 1 : nouvelle vitrine et nouvelle base technique

Document de conception, 25 décembre 2026. Statut : à approuver.

Maquettes de référence, dans `.superpowers/brainstorm/389402-1798151562/content/` à la racine du dossier `baill` :

- `parcours-recherche.html` : la recherche, les résultats et la carte (validée) ;
- `accueil-complet.html` : l'accueil complet (validée) ;
- `fiche-annonce.html` : la fiche d'une annonce et le contact (validée) ;
- `espace-bailleur.html` : la publication et le suivi des annonces (validée).

Elles font foi pour la mise en page, les couleurs, les polices et les textes. Les fichiers `accueil-recherche*.html` sont des étapes antérieures, à ne pas suivre.

## 1. Intention

BailleurNet est un site d'annonces de location au Cameroun. On le relance à zéro, sans données à reprendre, à Yaoundé d'abord, avec deux catégories : les meublés loués à la nuit et les logements loués au mois.

Le but : faciliter le plus possible la vie de ceux qui cherchent un logement et de ceux qui en proposent, avec un design moderne. Le problème de fond est la confiance : faux bailleurs, intermédiaires qui font payer des « frais de visite » de 5 000 à 10 000 FCFA, prix annoncés qui ne disent pas ce qu'il faut vraiment verser à l'entrée. Les gens utilisent surtout un téléphone Android, une connexion 3G chère, Mobile Money et WhatsApp.

Le modèle retenu est hybride : à terme, réservation et paiement dans le site pour les séjours, contact direct pour la location longue durée. Le travail est découpé en cinq projets successifs :

1. nouvelle vitrine et nouvelle base technique (ce document) ;
2. publication assistée (photos, note vocale, WhatsApp, IA) ;
3. confiance (vérification des bailleurs et des annonces, badge « Vérifié ») ;
4. réservation et paiement des séjours ;
5. offre Pro pour les agences.

Le projet 1 livre ce que voit le visiteur (accueil, recherche, résultats avec carte, fiche, contact), ce qu'il faut au bailleur pour publier et suivre ses annonces, et ce qu'il faut à l'équipe pour relire les annonces et traiter les signalements. Le tout sur un front neuf (Angular 22) et un back mis à jour (Laravel 13).

## 2. Objectifs, hors périmètre, à éviter

### Objectifs

- Chercher en une phrase, tapée ou dictée (« chambre moderne à Melen, moins de 40 000 par mois »). Le site montre ce qu'il a compris sous forme de filtres que l'on peut corriger.
- Chaque annonce montre le vrai prix : pour un prix au mois, le loyer et le total à verser à l'entrée (avance, caution, commission d'agent) ; pour un prix à la nuit, le prix par nuit et, si des dates ont été données, le total du séjour.
- Contacter en un geste, sans compte : WhatsApp avec un message déjà écrit qui cite la référence de l'annonce, ou un appel.
- Un bailleur publie une annonce en quelques minutes depuis son téléphone, et vérifie son numéro au moment d'envoyer. L'annonce est en ligne après relecture par l'équipe.
- Rapide en 3G, lisible par Google (fiches et pages de quartier), installable comme une appli, en français et en anglais.

### Hors périmètre (projets suivants)

- Publication assistée par l'IA, note vocale, publication par WhatsApp (projet 2).
- Vérification et badge « Vérifié » (projet 3). Sa place est prévue sur la photo principale ; rien ne s'affiche avant.
- Calendrier, réservation, paiement en ligne, avis (projet 4). Les dates d'une recherche ne filtrent pas les annonces.
- Offre Pro et mises en avant payantes (plus tard).
- Comptes visiteurs, assistant de discussion côté visiteur, applications natives.
- Autres catégories et autres villes : prévues dans le modèle de données, fermées au lancement.

### À éviter (ce serait un échec même si tout fonctionne)

- Promettre ce qu'on ne vérifie pas : « libre ce week-end » sans calendrier, « Vérifié » avant le projet 3, « sans intermédiaire » alors que des agents publient.
- Inventer des données, par exemple des prix de quartier au lancement alors qu'il n'y a pas encore d'annonces.
- Montrer l'adresse exacte d'un logement, y compris par la position GPS enregistrée dans les photos.
- Une recherche qui ne marche plus quand l'IA ne répond pas.
- Un site lourd, lent en 3G ou gourmand en données.

## 3. Contraintes

- **Versions :** Angular 22 (Node 24.15 ou plus ; le poste local a Node 24.19), Laravel 13 (PHP 8.3 ou plus ; le poste local a PHP 8.3.37), MySQL 8. Angular 18 n'est plus maintenu depuis le 21 novembre 2025, Laravel 10 depuis le 4 février 2025.
- **Poste local :** MySQL dans le conteneur `baill-mysql` sur le port 3307, API sur 8010, front sur 4200 (`.claude/launch.json`). Les ports 8000 et 3306 sont pris par d'autres projets.
- **Dépôts :** `baill-back` et `baill-front`, qui partent tous deux de la branche `up-app`. Le travail se fait sur une nouvelle branche dans chaque dépôt.
- **Aucune reprise de données :** ni annonce ni compte à migrer. Le modèle de données peut être refait librement.
- **Règles de confiance déjà actées :** la visite est toujours gratuite ; chaque annonce est relue avant d'être en ligne ; le prix affiché comprend caution, avance et commission ; on indique si l'annonce vient du propriétaire ou d'un agent, et l'agent affiche sa commission ; l'adresse exacte n'est jamais publiée.
- **Annonces gratuites, sans durée limite.** Le bailleur confirme tous les 15 jours que le logement est toujours libre, sinon l'annonce est masquée. Les anciens forfaits (gratuit d'un jour, mensuel, annuel) ne servent plus.
- **Données personnelles :** le numéro WhatsApp du bailleur est public par nature ; il donne son accord en publiant. Les visiteurs n'ont pas de compte ; leurs favoris restent sur leur téléphone. Aucun script tiers de publicité ou de mesure d'audience.
- **Formats :** montants en FCFA avec une espace entre les milliers (« 25 000 FCFA ») ; fuseau horaire Africa/Douala pour toutes les dates et les délais.

## 4. Façons envisagées

### Front

- **A. Mettre à jour l'app actuelle.** Fusionner la branche `test` (23 commits, 62 fichiers), passer d'Angular 18 à 22 une version à la fois, puis refaire les écrans visiteurs. L'admin (28 composants) et les écrans bailleurs restent utilisables pendant les travaux. En contrepartie : quatre mises à jour sur du code en grande partie remplacé, et Bootstrap, Material, jQuery et 8 800 lignes de CSS qui cohabitent longtemps avec le nouveau design. Les pages restent lourdes en 3G et le rendu côté serveur est délicat à ajouter.
- **B. Un nouveau front Angular 22 dans le même dépôt.** Une app neuve, avec seulement le nouveau design, rendue côté serveur pour Google et installable. On reprend de l'ancienne app ce qui marche encore. En contrepartie, le projet 1 doit reconstruire ce dont les bailleurs et l'équipe ont besoin au lancement.
- **Écartées :** changer de framework (Angular 22 a ce qu'il faut et l'équipe le connaît) ; deux fronts, un neuf pour les visiteurs et l'ancien pour les bailleurs (les bailleurs sont la priorité du lancement et resteraient sur l'ancien design).

**Choix de l'équipe, le 25 décembre 2026 : B.** Rien n'est en ligne, donc l'avantage de A (garder l'existant en marche) ne sert pas, et l'essentiel de ce que A garde serait refait de toute façon. La branche `test` n'est pas fusionnée ; on y reprend seulement les corrections utiles.

### Back

Une seule façon raisonnable : **mettre Laravel à jour sur place, de 10 à 13**, version par version. On garde ce qui marche (session par cookie, Stripe, Mobile Money par Freemopay, client IA, tâches planifiées) et on refait le modèle de données avec de nouvelles migrations. Repartir d'un projet Laravel vide referait ces branchements pour rien.

### Choix techniques présentés avec cette décision

- Carte schématique des quartiers en SVG, pas de carte des rues.
- Compréhension des phrases par des règles côté serveur, l'IA seulement en secours, et des filtres modifiables si elle échoue.
- Voix par la reconnaissance vocale du navigateur, sinon le micro du clavier.
- Rendu côté serveur des pages publiques, ce qui demande un serveur Node à côté de nginx.

## 5. Ce qui est décidé

### 5.1 Côté visiteur

**Accueil** (`accueil-complet.html`), de haut en bas :

1. la recherche, avec la sous-ligne « Annonces relues par notre équipe, à Yaoundé. La visite est toujours gratuite. » ;
2. les raccourcis par quartier ;
3. la rangée « Meublés à la nuit » ;
4. le bandeau jaune « La visite est toujours gratuite. », seul élément voyant de la page ;
5. la rangée « Logements au mois », avec la somme à l'entrée ;
6. l'encadré pour les bailleurs, avec « Publier une annonce » ;
7. la carte « Installer BailleurNet », sur téléphone seulement ;
8. le pied de page : liste des quartiers, liens, choix de la langue.

Sur téléphone, une barre de recherche compacte reste en haut quand on fait défiler. La rangée « Meublés à la nuit » montre les annonces qui ont un prix par nuit, et « Logements au mois » celles qui ont un prix mensuel, les plus récentes d'abord. Une rangée qui a moins de 3 annonces est masquée.

**Navigation sur téléphone :** une barre en bas avec Explorer, Favoris, Publier et Profil. Pour un bailleur connecté, « Mes annonces » se trouve sous Profil.

**Recherche et résultats** (`parcours-recherche.html`) :

- Un champ, un bouton micro et des exemples. Un raccourci de quartier lance la recherche sur ce quartier.
- Deux onglets avec leur nombre d'annonces : « Au mois » (les annonces qui ont un prix mensuel) et « À la nuit » (celles qui ont un prix par nuit). Un meublé proposé aux deux tarifs apparaît dans les deux.
- Ce qui a été compris s'affiche en étiquettes que l'on retire ou corrige : type, quartier, prix maximum, dates, équipements. La partie non comprise est montrée telle quelle, sans bloquer la recherche.
- L'adresse de la page de résultats contient les filtres compris, par exemple `/recherche?quartier=melen&type=chambre&max=40000&periode=mois`, pour que le bouton retour, le partage et Google fonctionnent. La phrase d'origine y figure aussi, pour l'affichage.
- Chaque carte d'annonce montre la photo, le titre, le quartier, le prix, le total à l'entrée (au mois) ou le total du séjour (à la nuit, si des dates ont été données), l'étiquette Propriétaire ou Agent, et le cœur des favoris.
- Ordre : les annonces mises en ligne ou confirmées le plus récemment d'abord. Les annonces masquées, louées, refusées ou en attente n'apparaissent jamais.
- Sur ordinateur, la liste et la carte sont côte à côte. Sur téléphone, on voit la liste, et un bouton fait passer à la carte.
- Quand rien ne correspond, ce qui sera fréquent au lancement : on le dit clairement, on propose de retirer un filtre et on montre les annonces des quartiers voisins.

**Carte des quartiers :**

- Une carte schématique par ville, en SVG, dessinée une fois (collines, lac, grands axes, noms des quartiers) comme dans les maquettes. Elle pèse quelques Ko et ne dépend d'aucun service de cartes.
- La carte montre les principaux quartiers. Les autres sont rattachés au plus proche pour l'affichage sur la carte, mais restent filtrables par leur nom.
- Chaque quartier affiche le prix médian de l'onglet courant s'il a au moins 5 annonces en ligne dans cet onglet ; sinon le nombre d'annonces ; rien s'il n'en a aucune.
- Toucher un quartier filtre les résultats, et le quartier choisi est mis en avant.
- Une ville sans carte fonctionne avec la liste seule.

**Fiche d'une annonce** (`fiche-annonce.html`) :

- Les photos (galerie avec compteur), le type et la fraîcheur (« publié il y a 3 jours »), le titre, le quartier et un repère (« à 5 minutes à pied de Polytechnique »).
- Qui publie : prénom et initiale, Propriétaire ou Agent, ancienneté sur le site.
- « Le vrai prix ». Au mois : le loyer, puis ce qu'il faut verser à l'entrée (avance en mois, caution, commission de l'agent) et le total. À la nuit : le prix par nuit et, si des dates sont connues, le nombre de nuits, la caution éventuelle et le total « À prévoir ».
- Ce qu'il y a (équipements), la description (repliée au-delà de quelques lignes), et le quartier sur la carte avec un cercle, sans adresse exacte : « L'adresse exacte vous est donnée par le propriétaire » (ou « par l'agent »).
- Le rappel jaune « La visite est gratuite. Ne versez rien avant d'avoir visité. », avec « Signaler l'annonce ».
- Des annonces similaires : même quartier, même onglet, prix proche. Sur téléphone aussi, en bas de la fiche.
- Sur téléphone, la barre « Contacter » reste en bas de l'écran.

**Contacter :**

- Le bouton ouvre un panneau avec un message WhatsApp déjà écrit dans la langue du site. Il contient le prénom du bailleur, le titre court, le quartier et la référence ; pour un séjour avec des dates, les dates. Deux ou trois questions s'ajoutent d'un geste (« L'eau et l'électricité sont-elles comprises ? », « Le prix se discute-t-il ? »). Puis « Ouvrir WhatsApp » ou « Appeler ».
- Le numéro n'est pas dans la page : il est demandé à l'API au moment du geste, ce qui gêne la collecte automatique des numéros. Chaque geste (WhatsApp ou appel) est compté pour les statistiques du bailleur.
- Aucun compte n'est demandé.

**Signaler une annonce :** un motif parmi « On m'a demandé de payer la visite », « Le logement est déjà loué », « Le prix n'est pas le bon », « Les photos ne correspondent pas », « Arnaque ou faux bailleur », « Autre », avec un commentaire et un numéro facultatifs. Le signalement va dans la file de l'équipe ; les signalements pour frais de visite passent en tête. C'est l'équipe qui masque ou retire l'annonce.

**Favoris :** le cœur enregistre l'annonce sur le téléphone, sans compte. Une page « Mes favoris » les liste et retire ceux qui ne sont plus en ligne.

**Pages de quartier :** `/yaounde/melen`, par exemple, montre les annonces du quartier avec les deux onglets, un court texte construit à partir du nom du quartier et un lien vers la recherche. Avec les fiches, ce sont elles que Google doit lire. Le pied de page y renvoie.

**Langues :** français par défaut, anglais sous `/en/…`, avec les balises qui indiquent à Google les deux versions. Tous les textes de l'interface sont traduisibles dès le départ. Le contenu des annonces n'est pas traduit.

**Installation :** manifeste et service worker. Sur Android, la carte « Installer » déclenche l'installation proposée par le navigateur ; sur iPhone, elle explique comment ajouter le site à l'écran d'accueil. Hors connexion, l'interface s'ouvre et affiche les dernières fiches consultées, avec un message clair pour le reste.

**Partage :** chaque fiche a son aperçu (photo, titre, prix, quartier) pour WhatsApp et les réseaux sociaux.

**Pages simples :** « Comment ça marche », qui explique aussi comment signaler une annonce (lien de l'accueil), les conditions d'utilisation et la confidentialité. Les textes juridiques sont fournis par l'équipe. Le pied de page propose aussi l'aide sur WhatsApp, vers un numéro de l'équipe réglé en configuration.

### 5.2 Comprendre la phrase

- Côté serveur, un service lit la phrase et renvoie des filtres structurés : onglet (mois ou nuit), type (chambre, studio, appartement, maison…), meublé ou non, quartier(s), prix minimum et maximum, dates (arrivée, départ, nombre de nuits), équipements, et la partie non comprise.
- **D'abord des règles**, insensibles aux accents et aux majuscules, en français et en anglais :
  - les noms des quartiers, leurs variantes et fautes courantes, et des repères connus (« Poly » ou « Polytechnique » pour Ngoa-Ekellé, « carrefour Bastos »…) ;
  - les montants : « 40 000 », « 40000 », « 40k », « 40 mille », « entre 20 et 30 000 », « moins de », « max » ;
  - les périodes : « par mois », « mensuel », « la nuit », « nuitée », « week-end » ;
  - les dates : « du 8 au 11 janvier », « ce week-end », « demain », « pour 3 nuits » ;
  - les équipements : « compteur individuel », « forage », « douche interne », « clim »…
- **Ensuite l'IA, en secours seulement**, quand il reste des mots importants non compris. On utilise le client Anthropic déjà présent dans le back (`app/Agent/AnthropicClient.php`), avec le modèle Haiku le plus récent, réglé par `ANTHROPIC_MODEL` (aujourd'hui `claude-haiku-5-5` ; le réglage par défaut actuel est `claude-haiku-4-5-20251001`).
  - La réponse est un JSON validé côté serveur : chaque valeur doit exister, et un quartier inconnu est ignoré.
  - Délai court, 3 secondes au plus (le client attend aujourd'hui jusqu'à 30 secondes).
  - Réponses mises en cache par phrase normalisée, et plafond d'appels par jour réglable.
- **Si l'IA n'est pas disponible** (pas de clé, délai dépassé, plafond atteint, erreur), on renvoie le résultat des règles, sans erreur pour le visiteur : il voit les étiquettes comprises, la partie non comprise et les raccourcis de quartier.
- Les phrases sont gardées 90 jours, sans adresse IP, pour améliorer les règles.
- **Objectif mesurable :** un corpus de tests d'au moins 100 phrases réalistes (fautes, anglais, montants variés) avec les filtres attendus. Les règles seules doivent en comprendre au moins 80 %.

### 5.3 Voix

- Le bouton micro utilise la reconnaissance vocale du navigateur (`SpeechRecognition` ou `webkitSpeechRecognition`), dans la langue du site. Il n'apparaît que si le navigateur la propose ; sinon, le micro du clavier du téléphone suffit.
- Le texte reconnu remplit le champ, et la personne peut le corriger avant de chercher. Les noms de quartier mal reconnus sont rattrapés par les règles.
- La page de confidentialité indique que, sur Chrome, la voix est traitée par un service de Google.

### 5.4 Côté bailleur

**Publier** (`espace-bailleur.html`), un formulaire en cinq étapes pensé pour le téléphone, que l'on peut remplir avant d'avoir un compte :

1. **Le logement :** propriétaire ou agent ; meublé ou non (un meublé se loue à la nuit, au mois ou les deux ; un logement non meublé se loue au mois) ; type ; quartier (liste avec recherche) et repère libre.
2. **Les photos :** 1 au minimum, 12 au maximum. Elles sont réduites sur le téléphone avant l'envoi, puis envoyées en arrière-plan pendant que la personne continue. La première sert de couverture.
3. **Le prix :** pour un prix au mois, le loyer, l'avance en mois, la caution en mois et, pour un agent, sa commission ; pour un prix à la nuit, le prix par nuit, en option par semaine, et une caution éventuelle. Le total que verront les visiteurs se calcule en direct.
4. **Les détails :** équipements à cocher, titre (proposé à partir du type et du quartier, modifiable), description.
5. **Contact et envoi :** numéro WhatsApp et numéro d'appel (par défaut celui du compte), accord pour leur publication, aperçu de l'annonce telle que les visiteurs la verront, puis « Envoyer ». Sans compte, le numéro est vérifié à ce moment par un code reçu par SMS.

Le brouillon est gardé sur le téléphone si la connexion coupe. Les photos envoyées mais jamais rattachées à une annonce sont effacées au bout de 24 heures. Après l'envoi, l'annonce est « En attente de relecture ».

**Compte et connexion :** numéro camerounais (+237) et code à usage unique envoyé par SMS, valable quelques minutes, avec un nombre d'essais limité. Prénom et nom, courriel facultatif. Le fournisseur de SMS est derrière une interface ; en local, le code est écrit dans les journaux. Le nombre de codes est limité par numéro et par adresse IP, pour contenir les coûts et les abus.

**Mes annonces :**

- L'état de chaque annonce : en attente, en ligne, refusée (avec le motif), masquée, louée.
- Les actions : modifier, « C'est loué », « Toujours libre », retirer l'annonce ; pour une annonce refusée, « Modifier et renvoyer ».
- Les compteurs par annonce : vues, contacts WhatsApp, appels.
- Les modifications du prix, des photos, du titre ou de la description repassent en relecture ; pendant ce temps, la version précédente reste en ligne.

**Disponibilité :** au 14e jour sans confirmation, un SMS demande si le logement est toujours libre, avec un lien qui confirme en un geste, sans mot de passe. Au 15e jour, l'annonce est masquée jusqu'à la confirmation. Une annonce marquée louée disparaît des résultats.

**SMS envoyés :** le code de connexion, l'acceptation de l'annonce, son refus avec le motif, et le rappel de disponibilité. Rien d'autre.

### 5.5 Côté équipe

- Dans le même front, des pages réservées aux rôles Admin et SuperAdmin, faites dans le même style que le reste, sans maquette dédiée. Le SuperAdmin gère en plus les comptes de l'équipe.
- **Relecture :** la file des annonces en attente, les plus anciennes d'abord, avec la fiche telle qu'elle apparaîtra. « Accepter » ou « Refuser » avec un motif (liste plus texte libre), envoyé au bailleur.
- **Signalements :** par annonce, avec les motifs, ceux pour frais de visite en tête. Masquer ou retirer l'annonce, bloquer le bailleur, classer le signalement.
- **Utilisateurs :** liste, recherche par numéro, bloquer ou débloquer.
- **Tableau :** annonces en ligne, en attente, signalements ouverts, contacts de la semaine.
- Le premier SuperAdmin est créé par une commande, avec un numéro fourni par la configuration, jamais écrit dans le code.

### 5.6 Données

Le modèle est refait avec de nouvelles migrations. Le développeur fixe le schéma exact ; voici ce qu'il doit porter.

- **Utilisateurs :** téléphone (unique, format international), date de vérification, prénom, nom, courriel facultatif, rôle (SuperAdmin, Admin, Annonceur), état (actif, bloqué), date d'inscription.
- **Villes et quartiers :** ville (Yaoundé active, Douala prévue) ; quartier avec nom, slug, variantes, repères, quartiers voisins, position sur la carte (ou quartier de rattachement), actif. Le développeur prépare une première liste pour Yaoundé à partir des quartiers des maquettes ; l'équipe la relit.
- **Catégories :** meublé et logement (non meublé) actifs ; les autres catégories de l'ancien seed (`CategorieTableSeeder` : véhicule, événementiel, terrain, etc.) existent mais sont fermées.
- **Annonces :** référence lisible (`BN-` suivi de chiffres), catégorie, type, titre, slug, description, quartier, repère, propriétaire ou agent, numéros WhatsApp et d'appel, prix par période (nuit, semaine, mois), avance en mois, caution, commission d'agent, état (brouillon, en attente, en ligne, refusée, masquée, louée, retirée), motif de refus, modifications en attente de relecture, date de mise en ligne, date de dernière confirmation, compteurs.
- **Photos :** fichier d'origine et tailles réduites en WebP, ordre, dimensions. Les métadonnées, dont la position GPS, sont retirées à l'enregistrement.
- **Équipements :** liste fixe avec un code et un libellé en français et en anglais, liée aux annonces. Pour commencer, ceux des maquettes : compteur individuel, douche interne, forage, gardien, placard, route bitumée, wifi, climatisation, groupe électrogène, parking, télévision, cuisine équipée.
- **Aussi :** signalements, journal de relecture (qui, quand, décision, motif), codes à usage unique, événements de contact (annonce, type, date), phrases de recherche (phrase, filtres compris, IA utilisée ou non, nombre de résultats).
- Les tables, modèles et services de paiement et de forfaits (Stripe, Mobile Money, `Abonnement`) sont repris tels quels pour les projets suivants, mais rien ne les expose dans le projet 1 : ni écran, ni route publique, ni webhook actif.

### 5.7 API

- Toujours sous `/api/v1`, en JSON.
- **Publique, sans compte :** quartiers d'une ville avec leurs chiffres pour la carte, compréhension d'une phrase, liste d'annonces filtrée, fiche, annonces similaires, numéro de contact (au geste, compté), signalement, confirmation de disponibilité par lien signé.
- **Bailleur :** demande et vérification du code, déconnexion, profil, ses annonces (créer, modifier, photos, confirmer, louée).
- **Équipe :** relecture, signalements, utilisateurs, tableau.
- La session reste un cookie HttpOnly (`auth_token`), lu par le middleware actuel `SetAuthorizationFromCookie`. L'API est servie depuis un sous-domaine du même site que le front, pour que le cookie suive.
- Limites de débit sur l'envoi de codes, les signalements, les numéros de contact, la compréhension des phrases et l'envoi de photos sans compte.

### 5.8 Front, technique

- Nouvelle app Angular 22 à la racine de `baill-front`, sur une nouvelle branche, qui remplace l'ancienne. L'ancien code reste dans l'historique et sur `up-app`.
- On reprend de l'ancienne app, en les réécrivant au besoin : les appels à l'API, l'intercepteur qui envoie le cookie (`withCredentials`) et la gestion des erreurs, et ce qui reste utile des traductions (`src/assets/i18n`). Rien d'autre n'est obligatoire.
- Aucune de ces dépendances : Bootstrap, jQuery, Angular Material, FontAwesome, axios, country-state-city. Les composants sont faits maison à partir des maquettes : couleurs, polices et rayons en variables CSS, icônes en SVG.
- **Rendu :** côté serveur pour l'accueil, les résultats, les pages de quartier et les fiches ; dans le navigateur pour l'espace bailleur et l'équipe. Plan du site (`sitemap.xml`) et balises d'aperçu pour le partage.
- **Polices :** Gabarito (600, 700, 800) pour les titres et les prix, Figtree (400 à 700) pour le texte, hébergées avec le site et limitées aux caractères latins.
- **Couleurs des maquettes :** vert `#177245`, vert foncé `#0F4D2F`, vert pâle `#E3F1E8`, encre `#142A1E`, gris-vert `#5B6B61`, filets `#DCE5DE`, fond `#F4F7F4`, jaune taxi `#F4C20D`.
- **Images :** plusieurs largeurs selon l'écran, chargement différé hors de l'écran, couleur de fond en attendant.
- **Budget de performance :** au plus 200 Ko de JavaScript compressé au premier chargement de l'accueil ; Lighthouse mobile d'au moins 90 en performance sur l'accueil, les résultats et une fiche ; LCP sous 2,5 secondes avec le bridage mobile de Lighthouse.
- **Accessibilité :** contrastes AA, navigation au clavier, focus visible, libellés sur les champs et les boutons, respect de la réduction des animations.
- **Tests :** tests unitaires avec l'outil livré avec Angular 22, et tests de bout en bout (Playwright) pour quatre parcours : chercher, ouvrir une fiche et le lien WhatsApp ; publier, relire, voir l'annonce en ligne ; signaler ; les favoris.

### 5.9 Back, technique

- Mise à jour sur place, sur une nouvelle branche partie de `up-app` : Laravel 10, puis 11, 12 et 13, en suivant les guides officiels, avec les paquets liés (Sanctum, Cashier, stripe-php).
- Breeze et la connexion par courriel et mot de passe sont retirés : tout le monde se connecte par téléphone et code, l'équipe comprise.
- Nouvelles migrations et nouveaux seeders. `php artisan migrate:fresh --seed` doit donner une base locale qui marche : Yaoundé, ses quartiers, les équipements, les catégories. Un seeder de démonstration, réservé au poste local, ajoute des annonces fictives clairement marquées.
- **Agent IA et ontologie :** leur code reste, mis en veille jusqu'au projet 2 derrière un réglage (`AGENT_ENABLED=false`) :
  - les routes de l'agent sont coupées ;
  - la génération de l'ontologie après chaque `migrate`, aujourd'hui déclenchée par `OntologyServiceProvider`, est désactivée, ainsi que la tâche `ontology:sync` ;
  - les outils de l'agent (`app/Agent/Tools`) dépendent de l'ancien modèle et seront adaptés au projet 2.
  Seul `AnthropicClient` sert dans le projet 1, pour la compréhension des phrases.
- **Tâches planifiées :** `payments:check` et `annonces:expire` sont coupées ; `sanctum:prune-expired` reste. Nouvelles tâches : rappel de disponibilité (J14) et masquage (J15), recalcul des prix médians par quartier, ménage des codes, des photos orphelines et des phrases de plus de 90 jours.
- **Photos :** réduction et conversion dans une file de tâches, retrait des métadonnées, stockage sur le disque public comme aujourd'hui (`/storage`), derrière une interface qui permettra un stockage externe plus tard.
- **Recherche :** requêtes MySQL sur des colonnes indexées (état, catégorie, quartier, prix). Pas de moteur de recherche externe au lancement.
- **Tests :** un test de fonctionnalité par route de l'API, et des tests unitaires pour la compréhension des phrases avec le corpus de la partie 5.2.

### 5.10 Hébergement

- Images Docker : l'API (PHP-FPM 8.3 et nginx ; l'image actuelle part de `php:8.2-fpm`), le front (serveur Node 24 pour le rendu côté serveur ; l'image actuelle ne sert que des fichiers statiques avec nginx), MySQL 8, et un processus pour la file de tâches et le planificateur, absent aujourd'hui.
- Un `docker-compose` de production accompagne les images. Le choix de l'hébergeur et la mise en ligne ne font pas partie du projet 1.

## 6. Laissé au développeur

Le schéma exact, les noms des routes et des composants, le découpage du front, l'outil de traduction (à condition de marcher avec le rendu côté serveur sans alourdir les pages), la gestion d'état, la bibliothèque d'images, le regroupement des migrations, la stratégie de cache, la pagination, l'outil de suivi des erreurs, et l'ordre des travaux, fixé dans le plan.

## 7. À fournir par l'équipe, hors développement

- Un compte chez un fournisseur de SMS pour le Cameroun, avec un nom d'expéditeur.
- Une clé d'API Anthropic (sans clé, la recherche marche avec les règles seules).
- Un hébergement, et le domaine bailleurnet.com, qui ne répondait pas le 25 décembre 2026 : à vérifier chez le registraire.
- La relecture de la liste des quartiers et des repères de Yaoundé.
- Les textes des conditions d'utilisation et de la politique de confidentialité.
- Les premières annonces : trouver les premiers bailleurs est la priorité du lancement.

## 8. Fini, c'est quand

- Sur un téléphone Android moyen en 3G simulée, un visiteur tape ou dicte une phrase, corrige les filtres, change d'onglet, utilise la carte, ouvre une fiche, voit le vrai prix et ouvre WhatsApp avec le message prérempli.
- Un bailleur publie depuis son téléphone, vérifie son numéro, suit l'état de son annonce jusqu'à sa mise en ligne, voit ses compteurs, confirme qu'elle est libre et la marque louée.
- L'équipe accepte ou refuse des annonces, traite des signalements et bloque un utilisateur.
- Google reçoit des fiches et des pages de quartier déjà rendues, et un plan du site.
- Le budget de performance et l'objectif de compréhension des phrases sont tenus ; les tests passent.

## 9. Choix faits pendant la conception, à vérifier

L'équipe n'a pas tranché explicitement ces points ; ils ont été fixés pour que le document soit complet.

1. Le prix médian d'un quartier ne s'affiche qu'à partir de 5 annonces ; sinon, le nombre d'annonces.
2. Une rangée de l'accueil qui a moins de 3 annonces est masquée ; une recherche vide propose de retirer un filtre et montre les quartiers voisins.
3. Les filtres compris figurent dans l'adresse de la page de résultats.
4. Le numéro du bailleur n'est demandé qu'au moment du geste « Contacter ».
5. Les signalements pour frais de visite passent en tête de file ; c'est l'équipe qui masque ou retire l'annonce.
6. Le formulaire se remplit avant d'avoir un compte ; le numéro est vérifié à l'envoi ; brouillon gardé sur le téléphone, photos envoyées en arrière-plan.
7. Les modifications importantes repassent en relecture, et la version précédente reste en ligne pendant ce temps.
8. Les SMS servent au code, à l'acceptation, au refus et au rappel du 14e jour ; masquage au 15e jour.
9. Connexion par téléphone et code pour tout le monde, l'équipe comprise ; plus de mot de passe.
10. L'agent IA et l'ontologie sont mis en veille jusqu'au projet 2.
11. Les phrases de recherche sont gardées 90 jours, sans adresse IP.
12. De 1 à 12 photos par annonce ; position GPS retirée des photos.
13. Aucun script tiers de publicité ou de mesure d'audience.
14. Les écrans de l'équipe n'ont pas de maquette dédiée.
15. Pour l'IA : 3 secondes au plus, plafond quotidien, modèle Haiku le plus récent.
16. Pas de moteur de recherche externe au lancement.
