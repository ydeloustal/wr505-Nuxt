import { expect, test, type Page } from '@playwright/test'

/**
 * `POST /auth/login` est simulé : le test ne dépend pas de la disponibilité de DummyJSON.
 * La réponse reprend celle de l'API pour des identifiants inconnus (400, « Invalid credentials »).
 */
const mockLogin = (page: Page, status: number, message: string) =>
  page.route('**/auth/login', route => route.fulfill({ status, json: { message } }))

const submitLogin = async (page: Page) => {
  await page.getByLabel('Identifiant').fill('inconnu')
  await page.getByLabel('Mot de passe').fill('mauvais-mot-de-passe')
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

test.beforeEach(async ({ page }) => {
  // `networkidle` : attend l'hydratation, sinon la saisie peut être écrasée par l'état initial de Vue.
  await page.goto('/connexion?redirect=/compte', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible()
})

test('identifiants invalides : le message d’erreur est annoncé', async ({ page }) => {
  await mockLogin(page, 400, 'Invalid credentials')
  await expect(page.getByRole('alert')).toHaveCount(0)

  await submitLogin(page)

  await expect(page.getByRole('alert')).toHaveText('Identifiant ou mot de passe incorrect.')
  // L'utilisateur reste sur le formulaire, sa saisie est conservée et il peut réessayer.
  await expect(page).toHaveURL(/\/connexion\?redirect=\/compte$/)
  await expect(page.getByLabel('Identifiant')).toHaveValue('inconnu')
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeEnabled()
})

test('service indisponible : le message ne met pas en cause les identifiants', async ({ page }) => {
  await mockLogin(page, 503, 'Service unavailable')

  await submitLogin(page)

  await expect(page.getByRole('alert')).toHaveText('Connexion impossible pour le moment.')
})
