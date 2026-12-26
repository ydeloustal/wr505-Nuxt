# Compte rendu d'accessibilité

Scores Lighthouse et rapports : [docs/lighthouse/](lighthouse/README.md).

## Parcours au clavier

Vérifié avec Playwright sur le build de production (`npm run test:e2e`), touches Tab, Entrée et Espace.

| Vérification | Résultat | Test |
| --- | --- | --- |
| « Aller au contenu » est le premier élément focusable et mène au `<main>` | conforme | `forms-a11y.spec.ts` |
| Coordonnées remplies avec Tab, dans l'ordre des champs, validées avec Entrée | conforme | `checkout.spec.ts` |
| Focus sur le `<h1>`, `<title>` et `aria-current="step"` à jour à chaque étape | conforme | `checkout.spec.ts` |
| Paiement choisi avec Espace, commande confirmée avec Entrée | conforme | `checkout.spec.ts` |
| Soumission invalide : focus sur le récapitulatif, chaque lien mène à son champ | conforme | `forms-a11y.spec.ts` |
| Identifiants refusés annoncés (`role="alert"`) | conforme | `login-error.spec.ts` |

La connexion et les étapes 1, 3, 4 et 5 du tunnel ont aussi été analysées avec axe-core, à 390 px de
large : aucune violation et aucun débordement horizontal.

### À faire à la main

- [ ] Parcours complet au clavier dans un vrai navigateur, sur tout le site.

## Lecteur d'écran

- [ ] À faire avec NVDA ou VoiceOver : catalogue, connexion, tunnel complet et une erreur de saisie.
      Noter ici l'outil et sa version, ce qui est annoncé et ce qui pose problème.

## Problèmes trouvés et corrigés

| Problème | Correction |
| --- | --- |
| L'en-tête devait être reparcouru au clavier à chaque page | Lien « Aller au contenu » |
| Sur le catalogue, ce lien s'arrêtait avant les filtres | Il place le focus sur le `<main>`, après les filtres |
| Erreurs du formulaire visibles, mais non reliées aux champs | `aria-invalid`, `aria-describedby` et récapitulatif qui reçoit le focus |
| Contour des champs du tunnel et de la connexion trop pâle (moins de 3:1) | Bordure plus foncée |
| Champ quantité du tunnel trop petit au doigt | Hauteur minimale de 44 px |
| L'en-tête collant pouvait masquer l'élément qui reçoit le focus | `scroll-padding-top` |
