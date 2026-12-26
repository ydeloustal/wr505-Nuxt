import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/**
 * Tests de bout en bout, lancés sur le build de production (`npm run build` au préalable).
 * En local, `PLAYWRIGHT_CHANNEL=chrome` utilise le Chrome installé au lieu de Chromium.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL },
    },
  ],
  webServer: {
    command: 'node .output/server/index.mjs',
    url: `http://localhost:${PORT}/connexion`,
    env: { PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
})
