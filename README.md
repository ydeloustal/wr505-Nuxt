# ChampaShop

Boutique fictive construite avec Nuxt 4, TypeScript et Pinia sur l'API DummyJSON : catalogue, comparateur, avis clients, panier avec promotions et tunnel de commande accessible. Les pages sont rendues côté serveur et leur état est partageable par l’URL.

## Liens

- Site déployé : https://wr505-nuxt.netlify.app/
- [Rapports Lighthouse](docs/lighthouse/README.md)
- [Compte rendu d'accessibilité](docs/accessibilite.md)
- [Notes de version](CHANGELOG.md)
- Usage de l'IA : [Maxime](docs/ai-usage/maxime.md), [Yoan](docs/ai-usage/yoan.md)

## Installation

Prérequis : Node.js 22 (version utilisée en CI) et npm.

```bash
npm ci
npm run dev
```

Le site est servi sur http://localhost:3000. Aucune variable d'environnement n'est obligatoire :

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `NUXT_PUBLIC_API_BASE` | Adresse de l'API | `https://dummyjson.com` |
| `NUXT_PUBLIC_DEMO_REVIEWS` | `true` : affiche le jeu de 56 avis de démonstration | `false` |

Pour lancer le build de production : `npm run build`, puis `npm run preview`.

## Architecture

| Dossier | Contenu |
| --- | --- |
| `app/pages/` | Une page par route : accueil, `/produits`, `/produits/[id]`, `/comparer`, `/panier`, `/connexion`, `/compte`, `/commande` |
| `app/components/` | Composants, rangés par fonctionnalité (`catalog`, `compare`, `form`, `recently`, `review`) |
| `app/composables/` | État lié à l'URL ou aux cookies, et chargement des données |
| `app/middleware/`, `app/plugins/` | Protection des pages privées, chargement de l'utilisateur avant le premier rendu |
| `stores/` | Stores Pinia : authentification et panier |
| `utils/` | Logique métier en fonctions pures, sans dépendance à Vue |
| `types/` | Types partagés, dont les réponses de DummyJSON |
| `tests/unit/`, `tests/e2e/` | Tests Vitest de `utils/`, parcours Playwright |

Une page lit son état (URL, cookie ou store), appelle DummyJSON, puis confie les calculs à `utils/` :
les règles métier se testent sans navigateur ni composant.

### Où est gardé l'état

| Donnée | Emplacement | Pourquoi |
| --- | --- | --- |
| Filtres du catalogue, tri des avis, produits comparés, étape de commande | URL | Partageable, compatible avec le bouton précédent et le rendu serveur |
| Panier, sélection du comparateur, vus récemment | Cookies persistants | Lus par le serveur : pas de saut d'affichage au chargement |
| Coordonnées et paiement choisis | Cookie de session | Conservés au rechargement, effacés à la fermeture du navigateur |
| Jetons de connexion | Cookies | Utilisateur connu dès le rendu serveur |

## Choix techniques

| Choix | Raison |
| --- | --- |
| Cookies plutôt que `localStorage` | `localStorage` n'existe pas côté serveur : le premier affichage serait faux |
| Prix en centimes entiers | Évite les erreurs d'arrondi des nombres à virgule |
| Un seul chargement du catalogue, filtré ensuite | DummyJSON ne filtre pas par prix ; le nombre de pages reste exact |
| Zod pour les formulaires | Règles et messages au même endroit, testables sans la page |
| Histogramme en SVG écrit à la main | Demandé par le sujet, sans librairie à charger, avec de vrais boutons |
| API simulée dans les tests de bout en bout | Résultat stable, aucun identifiant envoyé |

Le détail de chaque fonctionnalité est décrit dans les sections suivantes.

## Catalogue /produits

La page catalogue (`/produits`) affiche 12 produits par page avec image, titre, prix, note et badge de remise (`discountPercentage`). Elle propose recherche plein texte, filtre par catégorie, filtre de prix, tri par titre, prix ou note, et gère les états de chargement (squelettes), d’absence de résultat et d’erreur réseau (bouton « Réessayer »).

### L’URL est la source de vérité

Tout l’état de la vue est dans les query params : `page`, `q`, `category`, `sortBy`, `order`, `minPrice`, `maxPrice`. Seules les valeurs différentes des valeurs par défaut sont écrites (`/produits` = page 1, tri titre A → Z).

- Rechargement, bouton retour et lien partagé reproduisent la même vue, rendue côté serveur (SSR).
- Les valeurs invalides (`page=abc`, `sortBy=foo`, prix négatif, min supérieur à max) retombent sur des valeurs sûres au lieu de casser la page.
- Une page hors bornes (`?page=999`) est ramenée à la dernière page valide.
- Chaque changement de filtre ajoute une entrée d’historique (bouton retour) et remet la page à 1 ; la frappe dans la recherche remplace l’entrée courante.

### Recherche : debounce et réponses obsolètes

- Le champ de recherche n’écrit dans l’URL qu’après 300 ms sans frappe (`useDebouncedSync`).
- Le chargement dépend de `q` uniquement (clé de `useAsyncData`). Quand `q` change, Nuxt annule la requête en cours (`signal`) : une réponse ancienne ne peut jamais écraser une réponse plus récente.

## Stratégie pour le filtrage prix min/max

DummyJSON ne propose pas de filtre `minPrice` / `maxPrice`, ni de tri combiné à une recherche paginée sur tous les critères. La stratégie retenue est de **charger le catalogue une seule fois puis de filtrer, trier et paginer côté client** :

1. Un appel unique `GET /products?limit=0&select=…` (ou `/products/search?q=…` avec la même forme) renvoie tout le catalogue correspondant à la recherche.
2. Le filtre catégorie, le filtre de prix, le tri et la découpe en pages de 12 sont des fonctions pures (`utils/catalog.ts`) appliquées sur ce jeu de données.

### Justification

- **Appels** : un seul appel par recherche. Changer de catégorie, de prix, de tri ou de page n’appelle plus l’API. Seul un changement de `q` relance une requête.
- **Performance** : le paramètre `select` limite la réponse aux 7 champs affichés dans la liste (id, titre, prix, note, remise, catégorie, miniature). Pour les 194 produits, la réponse passe d’environ 306 Ko à 43 Ko. Filtrer 194 éléments côté client est négligeable.
- **Pagination** : elle est calculée après filtre et tri, sur le catalogue complet. Le nombre de résultats et de pages est donc toujours exact ; paginer côté API (`limit`/`skip`) puis filtrer le prix côté client aurait masqué des produits et faussé le nombre de pages.
- **SSR** : la requête est faite côté serveur ; la page arrive rendue, avec la bonne pagination pour l’URL demandée.
- **Limite connue** : si le catalogue atteignait plusieurs milliers de produits, il faudrait un endpoint côté serveur (BFF) qui filtre et pagine. Ce n’est pas nécessaire pour 194 produits.
- **Borne du curseur de prix** : fixe, `0 – 3000+` (`PRICE_CEILING` dans `utils/catalog.ts`), plutôt que calculée depuis le prix maximum du catalogue courant. Une borne dynamique change selon la recherche ou la catégorie active et déplacerait le curseur sous les pieds de l'utilisateur ; `3000+` reste lisible (prix DummyJSON observés jusqu'à ~2000 €) et couvre toute valeur au-delà sans exclure de produit quand le curseur est au maximum.

## Avis clients

La logique est dans `utils/reviews.ts` (fonctions pures testées avec `tests/fixtures/reviews.json`,
56 avis variés).

- **E-mails des auteurs (RGPD)** : l'API renvoie `reviewerEmail`. `toProduct` le retire dès la
  réception, donc avant que Nuxt n'écrive les données dans le HTML. Le type `Review` n'a pas ce
  champ : l'afficher par erreur ne compile pas.
- **Pourcentages qui totalisent 100 %** : arrondir chaque part séparément peut donner 99 ou 101.
  `computeRatingDistribution` applique la méthode du plus fort reste : chaque part est arrondie à
  l'entier inférieur, puis les points manquants vont aux parts qui ont perdu la plus grande
  fraction (à reste égal, la meilleure note d'abord). Exemple : trois notes à un tiers chacune
  donnent 34, 33 et 33 %.
- **Tri et filtre dans l'URL** (`?avis_tri=note_desc&avis_notes=4,5`, voir `useReviewFilters`) : ils
  s'appliquent aux avis déjà chargés, sans nouvel appel réseau ni remontée de la page. Les valeurs
  par défaut ne sont pas écrites et les valeurs inconnues sont ignorées.
- **Histogramme** (`ReviewHistogram.vue`) : SVG écrit à la main, sans librairie. Chaque ligne est un
  vrai `<button aria-pressed>` qui filtre la liste, utilisable au clavier. Le `viewBox` fait 100
  unités de large (1 unité = 1 %), et toutes les couleurs dérivent de `currentColor` pour rester
  lisibles en clair comme en sombre. Les lecteurs d'écran lisent une liste (« 5 étoiles, 21 avis,
  38 % »).
- **Note moyenne** : calculée à partir des avis listés, pour rester cohérente avec eux. Elle peut
  différer de la note en haut de la fiche (champ `rating` de DummyJSON, sans rapport avec les avis).
- **Démonstration** : DummyJSON ne renvoie que 3 avis par produit. Avec
  `NUXT_PUBLIC_DEMO_REVIEWS=true`, les fiches affichent les 56 avis du jeu de données.
  Ils sont servis par `/api/demo-reviews`, sans les e-mails : le fichier n'est jamais envoyé au navigateur.

## Moteur de promotions

Le fichier `utils/promotions.ts` expose une fonction pure `computeCart(...)` sans dépendance Vue ou Pinia. Tous les montants sont manipulés en centimes, et les règles de remise sont calculées localement, dans cet ordre :

1. **Remise beauté automatique** : dès que le panier contient au moins 3 articles cumulés de catégorie `beauty`, chaque ligne beauty est remisée de 10 %, arrondie au centime ligne par ligne (arrondi commercial, demi vers le haut). Cette remise ne dépend d’aucun code promo.
2. **Code `TROYES10`** : remise fixe de 10,00 € si le sous-total après remise beauté dépasse strictement 50,00 €. Le code est insensible à la casse et aux espaces (`" TrOyEs10 "` fonctionne). S’il est refusé (sous-total insuffisant ou code inconnu), `messages` explique pourquoi.
3. **Plafond de 25 %** : le total des remises ne peut jamais dépasser 25 % du sous-total brut (arrondi au centime). En cas de dépassement, c’est le code promo qui est réduit en conséquence, jamais la remise beauté ; un message informe de la réduction.
4. **Livraison** : 4,90 €, offerte si le montant après remises atteint 80,00 €, sauf si le panier contient un produit de catégorie `furniture` (livraison alors toujours facturée).

La logique est volontairement front-only car DummyJSON ne prend pas en charge les promotions côté API.

Le store Pinia (`stores/cart.ts`) convertit ses lignes de panier en `CartLine[]` avant d’appeler
`computeCart`, ce qui le garde découplé de la fonction pure. La page `/panier` consomme ce store :
ajout depuis le catalogue ou la fiche produit, modification des quantités, saisie d’un code promo
et affichage du résumé (sous-total, remises, livraison, total, messages d’erreur).

### Panier rattaché au compte

Le cookie `cart` ne contient plus un seul panier mais deux compartiments : `guest` (navigation sans
connexion) et `byUser` (un panier par id de compte DummyJSON). Le panier affiché dépend du compte
actuellement connecté (store `stores/auth.ts`) :

- Un panier constitué sans être connecté est **fusionné à la connexion** avec celui du compte
  (fonction pure `mergeCarts(guest, account, stockById)` de `utils/cart.ts`) :
  - le panier du compte est lu via `GET /carts/user/{id}` et réuni avec celui déjà mémorisé
    pour ce compte sur ce navigateur ;
  - un produit présent des deux côtés garde **la plus grande des deux quantités**, plafonnée au
    stock ; un produit présent d'un seul côté est conservé ;
  - les paniers DummyJSON n'ont ni catégorie ni stock : chaque produit est relu en parallèle
    (`/products/{id}?select=id,title,thumbnail,category,price,stock`) pour que le moteur de
    promotions et le plafond de stock restent justes ;
  - un message annoncé (`aria-live`) résume la fusion (« 2 articles de votre compte ont été
    ajoutés à votre panier »), puis le compartiment `guest` est vidé ;
  - si l'API du panier ne répond pas, la fusion se fait avec le seul panier mémorisé.
- Les articles ajoutés une fois connecté vont dans `byUser[<id>]` ; se déconnecter fait
  immédiatement réafficher le panier `guest`, désormais vide — le panier du compte disparaît de
  l'écran sans être perdu, il réapparaît à la reconnexion.
- `/panier` mène au tunnel `/commande`, qui exige une connexion : le panier invité est conservé
  pendant la connexion, puis fusionné.

## Tunnel de commande /commande

Cinq étapes, l'étape courante dans l'URL (`?etape=3`) : chaque passage d'étape ajoute une entrée
d'historique, donc le bouton « Retour » comme le bouton précédent du navigateur fonctionnent.

1. **Panier** : récapitulatif du moteur de promotions, quantités modifiables.
2. **Connexion** : `/commande` est protégée par le middleware `auth` ; un invité est envoyé sur
   `/connexion?redirect=/commande` puis ramené dans le tunnel (la fusion du panier a lieu à ce moment).
3. **Coordonnées** : nom, adresse, code postal, ville, téléphone, pré-remplis depuis `/auth/me`
   sans jamais écraser une saisie ; validation Zod (`shippingSchema`, messages en français).
4. **Livraison et paiement** : livraison standard au tarif du moteur de promotions, paiement fictif
   « Carte » ou « Virement » sans aucune donnée bancaire.
5. **Confirmation** : `POST /carts/add`, numéro de commande affiché, panier vidé.

- La logique est en fonctions pures dans `utils/checkout.ts` (testées) : `resolveStep` empêche
  d'ouvrir une étape dont les précédentes sont incomplètes (URL réécrite), `stepTitle` produit le
  `<title>` « Étape 3 sur 5 – Coordonnées · ChampaShop ».
- La saisie est gardée dans un cookie de session `checkout` (`sameSite: strict`, effacé à la
  fermeture du navigateur) : un rechargement retrouve l'étape et les données, et le rendu serveur
  affiche la même étape que le client. Modifier une coordonnée validée oblige à la revalider.
- Indicateur `<nav aria-label="Étapes de la commande">` avec `aria-current="step"` ; à chaque
  changement d'étape, le focus est placé sur le `<h1>` (`tabindex="-1"`).
- DummyJSON renvoie toujours le même id de panier : le numéro de commande le complète avec
  l'horodatage (`CS-51-…`) pour rester distinct d'une commande à l'autre.

### Formulaires accessibles

- `FormField` relie libellé, champ et message d'erreur (`aria-invalid`, `aria-describedby`) et écrit
  « (obligatoire) » en toutes lettres. `FormErrorSummary` affiche le récapitulatif en haut du
  formulaire : il reçoit le focus et chaque erreur est un lien vers son champ. Les deux servent à la
  connexion et au tunnel.
- La validation passe par des schémas Zod et une seule fonction pure, `fieldErrors` (`utils/validation.ts`).
- Les erreurs réseau et les identifiants refusés sont annoncés dans un `role="alert"`.
- Lien « Aller au contenu » en premier élément focusable du site : il place le focus sur le `<main>`.

## Authentification DummyJSON

La page `/connexion` appelle `POST /auth/login` (compte de démonstration : `emilys` / `emilyspass`).
`accessToken` et `refreshToken` sont stockés en cookies via `useCookie` (store `stores/auth.ts`),
lisibles côté serveur comme côté client puisque DummyJSON est appelé directement depuis le
navigateur (API publique, CORS ouvert) : un cookie `httpOnly` empêcherait ces appels.

- **Pas de flash de l'état déconnecté** : le plugin `app/plugins/auth.ts` appelle `GET /auth/me`
  avant le premier rendu, côté serveur comme côté client. Le payload Pinia hydraté depuis le
  serveur évite un second appel inutile une fois sur le client.
- **Middleware `auth`** (`app/middleware/auth.ts`) : protège `/compte` et `/commande`, et redirige vers
  `/connexion?redirect=...`, la page demandée est rouverte après connexion.
- **Rafraîchissement en single-flight** : `authFetch` (dans `stores/auth.ts`) rejoue tout appel
  authentifié ayant reçu une 401 après un rafraîchissement. La promesse de rafraîchissement est
  gardée dans une variable fermée sur l'instance du store (donc par requête en SSR, par onglet en
  client) plutôt que dans une variable de module : plusieurs appels en 401 simultanés déclenchent
  un seul `POST /auth/refresh`, tous attendent la même promesse puis sont rejoués. Testable en
  réglant une expiration courte (`expiresInMins: 1`) via le champ « Options avancées » du
  formulaire de connexion.
- **Déconnexion** : `auth.logout()` vide les cookies et l'état utilisateur, puis retour à l'accueil.

## Tests

```bash
npm test
```

`tests/unit/promotions.spec.ts` reproduit les 8 scénarios chiffrés du sujet et couvre les 4 règles de `computeCart` (remise beauté, code
TROYES10, plafond à 25 %, livraison) ainsi que des cas limites (panier vide, quantités à 0,
code promo invalide ou composé uniquement d’espaces). La couverture est vérifiée avec :

```bash
npm run test:coverage
```

Un seuil de 90 % (lignes et branches) est imposé dans `vitest.config.ts` sur `utils/`, et un seuil
dédié de 90 % (lignes, branches et fonctions) sur `utils/promotions.ts` :
la commande échoue si la couverture passe en dessous, ce qui permet à la CI de bloquer une
régression de tests sur le moteur de promotions.

### Tests de bout en bout

Les tests Playwright (`tests/e2e/`) tournent sur le build de production, en local comme en CI :

```bash
npx playwright install chromium   # une seule fois
npm run build
npm run test:e2e
```

Pour utiliser le Chrome déjà installé, définir `PLAYWRIGHT_CHANNEL=chrome`. Les appels à DummyJSON
sont simulés avec `page.route()`. Les éléments sont cherchés par rôle et par libellé
(`getByRole`, `getByLabel`) : un élément introuvable signale souvent un problème d'accessibilité.

### Accessibilité Lighthouse

`npm run lighthouse` (après `npm run build`) mesure chaque page en mode navigation, mobile, et échoue
si un score d'accessibilité passe sous 95. La CI lance la même commande. Les rapports sont dans
[`docs/lighthouse/`](docs/lighthouse/README.md).

## Scripts disponibles

| Script | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run preview` | Prévisualisation du build |
| `npm run lint` | ESLint (`@nuxt/eslint`) |
| `npm run typecheck` | Vérification des types (`nuxt typecheck`) |
| `npm test` | Tests Vitest |
| `npm run test:coverage` | Tests avec couverture (`@vitest/coverage-v8`) |
| `npm run test:e2e` | Tests de bout en bout (Playwright, après `npm run build`) |
| `npm run lighthouse` | Scores d'accessibilité Lighthouse (après `npm run build`) |

## Conventions Git

- Branches protégées : `main` (production) et `develop` (intégration). Pas de push direct ni de force-push.
- Une branche par fonctionnalité depuis `develop` : `feature/<n° d'issue>-<nom>`. Les livraisons passent par
  `release/vX.Y.Z` et les correctifs urgents par `hotfix/<nom>`, fusionnés dans `main` et `develop`.
- Commits au format Conventional Commits (`feat:`, `fix:`, `test:`, `chore:`, `docs:`).
- Toute modification passe par une Pull Request (template fourni) : 1 approbation minimum et CI verte
  (install, lint, typecheck, tests, build, Playwright, Lighthouse) avant merge.
- Labels : `feature`, `bug`, `bug-prod`, `a11y`, `test`. Un milestone par semaine.

## Répartition des rôles

| Semaine | Maxime | Yoan |
| --- | --- | --- |
| 1 (v0.1) | Première version du catalogue (F1) et du moteur de promotions (F4), authentification (F5), panier rattaché au compte, borne de prix fixe, correctif du panier invité perdu à la connexion | Mise en place du projet, CI et outillage, finalisation du catalogue (F1), fiche produit (F2), panier avec stock et cookie (F3) |
| 2 (v0.2.0) | Page `/comparer` et tableau comparatif (F6) | Sélection du comparateur (F6), produits vus récemment (F7), release |
| 3 (v1.0.0) | Avis clients et histogramme (F8), test Playwright de la connexion refusée, Lighthouse des pages publiques et seuil en CI | Fusion des paniers, tunnel de commande et formulaires accessibles (F9), test Playwright de la commande, Lighthouse du tunnel, README final, release |

Chaque pull request est relue et approuvée par l'autre membre.

## Usage de l’IA

Chaque membre documente son usage dans `docs/ai-usage/<prenom>.md`.
