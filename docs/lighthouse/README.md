# Rapports Lighthouse : accessibilité

Mesures du 26/12/2026 avec Lighthouse 13.9.0, mode navigation, mobile, sur le build de production.
Objectif du sujet : 95 ou plus.

| Page | URL | Score | Rapport |
| --- | --- | --- | --- |
| Accueil | `/` | 100 | [page-.html](page-.html) |
| Catalogue | `/produits` | 100 | [page-produits.html](page-produits.html) |
| Fiche produit (avec les avis) | `/produits/1` | 100 | [page-produits_1.html](page-produits_1.html) |
| Comparateur (3 produits) | `/comparer?ids=1,2,3` | 100 | [page-comparer.html](page-comparer.html) |
| Tunnel 1/5, panier | `/commande` | 100 | [tunnel-etape-1.html](tunnel-etape-1.html) |
| Tunnel 2/5, connexion | `/connexion?redirect=/commande` | 100 | [tunnel-etape-2.html](tunnel-etape-2.html) |
| Tunnel 3/5, coordonnées | `/commande?etape=3` | 100 | [tunnel-etape-3.html](tunnel-etape-3.html) |
| Tunnel 4/5, livraison et paiement | `/commande?etape=4` | 100 | [tunnel-etape-4.html](tunnel-etape-4.html) |
| Tunnel 5/5, confirmation | `/commande?etape=5` | 100 | [tunnel-etape-5.html](tunnel-etape-5.html) |

## Refaire les mesures

```bash
npm run build
npm run lighthouse
```

La commande met à jour les rapports de ce dossier et échoue sous 95. Les pages publiques sont listées
dans `lighthouserc.cjs`. Les ports 3000, 4010, 4174 et 9333 doivent être libres.

Sans Chrome installé, indiquer un Chromium existant avec la variable `CHROME_PATH`.

Le tunnel demande une session, un panier et des coordonnées : `scripts/lighthouse-tunnel.mjs` les
fournit par cookies, avec un compte simulé en local, et vérifie que chaque étape affichée est la bonne
avant de la mesurer. Chaque étape est mesurée à l'ouverture de la page, sans erreur de saisie affichée.

## Limites

Lighthouse ne détecte qu'une partie des problèmes d'accessibilité : un score de 100 ne remplace ni le
parcours au clavier ni le test au lecteur d'écran, décrits dans `docs/accessibilite.md` (#45).
