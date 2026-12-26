# Changelog

## [1.0.1] - 2026-12-26

Corrections après relecture des énoncés. Aucun changement visible sur le site.

### Ajouté
- Tests : les 8 scénarios de promotions du sujet, avec leurs montants exacts.
- `docs/accessibilite.md` : résultat du parcours manuel au clavier.

### Modifié
- Types de retour explicites sur tous les composables et les stores.

## [1.0.0] - 2026-12-26

Fonctionnalités de la semaine 3 : avis clients, tunnel de commande et accessibilité.

### Ajouté
- F8 : section « Avis clients » sur la fiche produit, avec note moyenne, tri et filtre par notes reflétés dans l'URL sans nouvel appel réseau.
- F8 : histogramme SVG des notes, cliquable et utilisable au clavier.
- F9 : tunnel `/commande` en 5 étapes (panier, connexion, coordonnées, livraison et paiement, confirmation), une URL par étape, saisie conservée avec « Retour » et le bouton précédent du navigateur, numéro de commande affiché.
- F9 : à la connexion, le panier du compte DummyJSON est récupéré et fusionné avec le panier invité, avec un message annoncé.
- Formulaires accessibles : validation Zod en français, récapitulatif d'erreurs qui reçoit le focus, erreurs reliées aux champs.
- Lien « Aller au contenu » sur toutes les pages.
- Tests Playwright (connexion refusée, formulaires, parcours invité jusqu'à la commande) lancés en CI sur le build de production.
- Rapports Lighthouse dans `docs/lighthouse/` pour les pages publiques et les 5 étapes du tunnel, seuil d'accessibilité de 95 bloquant en CI, et compte rendu `docs/accessibilite.md`.
- README : installation, architecture, choix techniques et rôles.
- Seuil de couverture de 90 % propre à `utils/promotions.ts`.

### Modifié
- Fusion des paniers : un produit présent des deux côtés garde la plus grande quantité, plafonnée au stock, au lieu de la somme.
- La page `/panier` mène au tunnel de commande ; l'ancienne validation directe est retirée.
- Les notes sont affichées au format français partout.

### Sécurité
- L'adresse e-mail des auteurs d'avis est retirée dès la réception de la réponse de l'API : elle n'est jamais écrite dans le HTML.
- Le jeu d'avis de démonstration est servi sans e-mails par une route serveur : il n'est plus publié dans le JavaScript du site.

## [0.2.0] - 2026-12-14

Fonctionnalités de la semaine 2 : comparateur et produits vus récemment.

### Ajouté
- F6 : bouton « Comparer » (bascule `aria-pressed`) sur les cartes et la fiche produit, 3 produits maximum avec message annoncé au 4ᵉ, barre « Comparer (n/3) » et sélection persistée dans le cookie `compare`.
- F6 : page `/comparer?ids=…` pilotée par l'URL (rendu SSR), URL normalisée (identifiants invalides, inexistants, dupliqués ou en trop retirés), proposition de remplacer sa sélection par celle d'un lien partagé, chargement parallèle tolérant aux échecs, bouton « Copier le lien » avec repli.
- F6 : tableau comparatif accessible (`caption`, `th scope`), meilleure valeur signalée par un libellé texte, option « Afficher uniquement les différences », colonne figée sur mobile, état vide.
- F7 : « Vus récemment » sur l'accueil et la fiche produit (10 produits, sans doublon, cookie `recently_viewed` 30 jours lu en SSR), bouton « Effacer l'historique ».
- Fonctions pures testées : `parseCompareIds`, `toggleCompare`, `pushRecentlyViewed`, `parseRecentlyViewedCookie`.

### Modifié
- Refonte visuelle sobre de toutes les pages.

### Corrigé
- Le champ « Code promo » ne propose plus que des codes valides.
- Un cookie `compare` ou `recently_viewed` corrompu est réinitialisé sans faire planter la page.

## [0.1.2] - 2026-10-12

### Modifié
- README : ajout de l'URL du site déployé.
- CI : les tests tournent avec `test:coverage`, le seuil de 90 % (lignes et branches) sur `utils/` fait échouer la CI.

## [0.1.1] - 2026-10-07

### Corrigé
- Le panier constitué sans être connecté n'est plus perdu à la connexion : il est fusionné dans le panier du compte (quantités cumulées, plafonnées au stock).

## [0.1.0] - 2026-10-01

Première version : socle du projet et fonctionnalités de la semaine 1.

### Ajouté
- Socle : Nuxt, Pinia, ESLint, Prettier, Vitest, workflow CI sur les pull requests, template de PR.
- F1 : catalogue `/produits` (pagination à 12, recherche avec debounce, filtres catégorie et prix, tri, URL comme source de vérité, états chargement / vide / erreur).
- F2 : fiche produit `/produits/[id]` (galerie, stock, SEO, vraie 404).
- F3 : panier avec plafond de stock et persistance par cookie, rattaché au compte, validation de commande.
- F4 : moteur de promotions `computeCart` (remise beauté, code `TROYES10`, plafond de 25 %, livraison), couverture ≥ 90 %.
- F5 : authentification DummyJSON (cookies, middleware `auth`, rafraîchissement single-flight, déconnexion).
- Journaux d'usage de l'IA dans `docs/ai-usage/`.

### Modifié
- Borne du filtre de prix fixée à 0 – 3000+.

### Corrigé
- Page catalogue déplacée en `produits/index.vue` pour que la fiche produit s'affiche.
- Validation de la forme d'un panier lu dans le cookie.
