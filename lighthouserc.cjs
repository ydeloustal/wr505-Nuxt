/**
 * Lighthouse CI : navigation, mobile (réglages par défaut de Lighthouse), sur le build de
 * production. Le seuil est bloquant : un score d'accessibilité sous 95 fait échouer la commande.
 */
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node .output/server/index.mjs',
      startServerReadyPattern: 'Listening',
      numberOfRuns: 1,
      url: [
        'http://localhost:3000/',
        'http://localhost:3000/produits',
        'http://localhost:3000/produits/1',
        'http://localhost:3000/comparer?ids=1,2,3',
      ],
      settings: { onlyCategories: ['accessibility'] },
    },
    assert: {
      assertions: {
        'categories:accessibility': ['error', { minScore: 0.95 }],
      },
    },
    upload: {
      target: 'filesystem',
      // Les rapports HTML sont versionnés comme preuve (voir docs/lighthouse/README.md).
      outputDir: 'docs/lighthouse',
      reportFilenamePattern: 'page-%%PATHNAME%%.%%EXTENSION%%',
    },
  },
}
