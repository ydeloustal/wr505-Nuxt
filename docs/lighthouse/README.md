# Rapports Lighthouse : accessibilité

Mesures du 26/12/2026 avec Lighthouse 13.9.0, mode navigation, mobile, sur le build de production.
Objectif du sujet : 95 ou plus.

| Page | URL | Score | Rapport |
| --- | --- | --- | --- |
| Accueil | `/` | 100 | [page-.html](page-.html) |
| Catalogue | `/produits` | 100 | [page-produits.html](page-produits.html) |
| Fiche produit (avec les avis) | `/produits/1` | 100 | [page-produits_1.html](page-produits_1.html) |
| Comparateur (3 produits) | `/comparer?ids=1,2,3` | 100 | [page-comparer.html](page-comparer.html) |
| Tunnel de commande, 5 étapes | `/commande` | à mesurer | après le merge de #42 et #43 |

## Refaire les mesures

```bash
npm run build
npm run lighthouse
```

La commande met à jour les rapports de ce dossier et échoue sous 95. Les pages mesurées sont listées
dans `lighthouserc.cjs`. Le port 3000 doit être libre.

## Limites

Lighthouse ne détecte qu'une partie des problèmes d'accessibilité : un score de 100 ne remplace ni le
parcours au clavier ni le test au lecteur d'écran, décrits dans `docs/accessibilite.md` (#45).
