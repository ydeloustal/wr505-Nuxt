import { expect, test, type Page } from '@playwright/test'

const USER = { id: 1, username: 'emilys', email: 'emily@example.com', firstName: 'Emily', lastName: 'Johnson', gender: 'female', image: '' }

const openShippingStep = async (page: Page) => {
  await page.route('**/auth/login', route => route.fulfill({ json: { ...USER, accessToken: 'jeton-de-test', refreshToken: 'jeton-de-test' } }))
  await page.route('**/auth/me', route => route.fulfill({ json: USER }))
  await page.route('**/carts/user/1', route => route.fulfill({ json: { carts: [], total: 0, skip: 0, limit: 0 } }))

  await page.goto('/produits', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /^Ajouter .* au panier$/ }).first().click()
  await page.goto('/commande', { waitUntil: 'networkidle' })
  await page.getByLabel('Identifiant').fill('emilys')
  await page.getByLabel('Mot de passe').fill('emilyspass')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coordonnées' })).toBeFocused()
}

test('« Aller au contenu » est le premier élément focusable et saute l’en-tête', async ({ page }) => {
  await page.goto('/produits', { waitUntil: 'networkidle' })

  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: 'Aller au contenu' })
  await expect(skipLink).toBeFocused()
  await expect(skipLink).toBeInViewport()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  // Tab continue dans la page, après l'en-tête et les filtres, et l'URL n'a pas changé.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('main').locator(':focus')).toHaveCount(1)
  await expect(page).toHaveURL(/\/produits$/)
})

test('coordonnées invalides : récapitulatif focalisé, liens vers les champs, messages reliés', async ({ page }) => {
  await openShippingStep(page)
  await page.getByLabel('Code postal').fill('123')
  await page.getByRole('button', { name: 'Continuer' }).click()

  const summary = page.getByRole('group', { name: '4 erreurs à corriger' })
  await expect(summary).toBeFocused()

  const postalCode = page.getByLabel('Code postal')
  await expect(postalCode).toHaveAttribute('aria-invalid', 'true')
  await expect(postalCode).toHaveAccessibleDescription('Le code postal doit contenir 5 chiffres.')
  await expect(page.getByLabel('Nom complet')).not.toHaveAttribute('aria-invalid')

  await summary.getByRole('link', { name: 'Le code postal doit contenir 5 chiffres.' }).press('Enter')
  await expect(postalCode).toBeFocused()
  await expect(postalCode).toBeInViewport()
})

test('paiement non choisi : l’erreur mène au premier choix', async ({ page }) => {
  await openShippingStep(page)
  await page.getByLabel('Adresse').fill('12 rue de la Paix')
  await page.getByLabel('Code postal').fill('10000')
  await page.getByLabel('Ville').fill('Troyes')
  await page.getByLabel('Téléphone').fill('06 12 34 56 78')
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Confirmer la commande' }).click()

  const summary = page.getByRole('group', { name: '1 erreur à corriger' })
  await expect(summary).toBeFocused()
  await summary.getByRole('link').press('Enter')
  await expect(page.getByRole('radio', { name: 'Carte' })).toBeFocused()
})

test('connexion sans identifiants : erreurs signalées sans appel réseau', async ({ page }) => {
  let calls = 0
  await page.route('**/auth/login', (route) => {
    calls += 1
    return route.abort()
  })
  await page.goto('/connexion', { waitUntil: 'networkidle' })
  await page.getByLabel('Identifiant').fill('')
  await page.getByLabel('Mot de passe').fill('')
  await page.getByRole('button', { name: 'Se connecter' }).click()

  await expect(page.getByRole('group', { name: '2 erreurs à corriger' })).toBeFocused()
  await expect(page.getByLabel('Identifiant')).toHaveAccessibleDescription('Indiquez votre identifiant.')
  expect(calls).toBe(0)
})
