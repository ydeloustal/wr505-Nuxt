import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    passWithNoTests: true,
    // tests/e2e est réservé à Playwright.
    include: ['tests/unit/**/*.spec.ts'],
    exclude: ['node_modules', '.nuxt', '.output'],
    coverage: {
      provider: 'v8',
      include: ['utils/**/*.ts'],
      thresholds: {
        // Seuil global sur utils/ et seuil imposé par le sujet sur le moteur de promotions.
        lines: 90,
        branches: 90,
        'utils/promotions.ts': { lines: 90, branches: 90, functions: 90 },
      },
    },
  },
})
