import { expect, test, type Page } from '@playwright/test'

/**
 * Parcours « invité → connexion → fusion du panier → commande ».
 *
 * Les appels faits par le navigateur (compte, panier du compte, commande) sont simulés avec
 * `page.route()` : le résultat attendu ne dépend pas des données de DummyJSON.
 */
const PRODUCT_A = { id: 1, title: 'Essence Mascara Lash Princess', price: 9.99, category: 'beauty', stock: 99, thumbnail: '' }
const PRODUCT_B = { id: 2, title: 'Eyeshadow Palette with Mirror', price: 19.99, category: 'beauty', stock: 34, thumbnail: '' }
const PRODUCT_C = { id: 3, title: 'Powder Canister', price: 14.99, category: 'beauty', stock: 89, thumbnail: '' }
const PRODUCTS = [PRODUCT_A, PRODUCT_B, PRODUCT_C]

const USER = { id: 1, username: 'emilys', email: 'emily@example.com', firstName: 'Emily', lastName: 'Johnson', gender: 'female', image: '' }

const mockAccount = async (page: Page) => {
  await page.route('**/auth/login', route => route.fulfill({ json: { ...USER, accessToken: 'jeton-de-test', refreshToken: 'jeton-de-test' } }))
  await page.route('**/auth/me', route => route.fulfill({ json: USER }))
  // Compte : A × 3 et C × 1.
  await page.route('**/carts/user/1', route => route.fulfill({
    json: { carts: [{ id: 1, userId: 1, products: [{ ...PRODUCT_A, quantity: 3 }, { ...PRODUCT_C, quantity: 1 }] }], total: 1, skip: 0, limit: 1 },
  }))
  await page.route(/dummyjson\.com\/products\/\d+/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop())
    return route.fulfill({ json: PRODUCTS.find(product => product.id === id) })
  })
}

const addFromCatalogue = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`${title}.*au panier`) }).click()

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })

/** À chaque étape : focus sur le titre, étape courante annoncée et `<title>` à jour. */
const expectStep = async (page: Page, step: number, label: string) => {
  await expect(heading(page, label)).toBeFocused()
  await expect(page).toHaveTitle(`Étape ${step} sur 5 – ${label} · ChampaShop`)
  await expect(page.getByRole('navigation', { name: 'Étapes de la commande' }).getByRole('listitem').filter({ hasText: label }))
    .toHaveAttribute('aria-current', 'step')
}

/** Passe au champ suivant avec Tab, vérifie que c'est le bon, puis remplace son contenu. */
const typeInNextField = async (page: Page, label: string, value: string) => {
  await page.keyboard.press('Tab')
  await expect(page.getByLabel(label)).toBeFocused()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type(value)
}

/** Invité avec A × 2 et B × 1, redirigé vers la connexion, puis connecté et ramené au tunnel. */
const reachCheckout = async (page: Page) => {
  await mockAccount(page)

  // `networkidle` : attend l'hydratation, sinon les clics précèdent les écouteurs de Vue.
  await page.goto('/produits?category=beauty', { waitUntil: 'networkidle' })
  await addFromCatalogue(page, PRODUCT_A.title)
  await addFromCatalogue(page, PRODUCT_A.title)
  await addFromCatalogue(page, PRODUCT_B.title)
  await expect(page.getByRole('link', { name: 'Panier, 3 articles' })).toBeVisible()

  await page.goto('/commande', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/connexion\?redirect=\/commande$/)

  await page.getByLabel('Identifiant').fill('emilys')
  await page.getByLabel('Mot de passe').fill('emilyspass')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/commande$/)
  await expect(heading(page, 'Panier')).toBeVisible()
}

test('invité → connexion → fusion du panier → commande', async ({ page }) => {
  await reachCheckout(page)

  // Fusion : la plus grande quantité pour A, B et C conservés.
  const quantityOf = (title: string) => page.getByRole('spinbutton', { name: `Quantité pour ${title}` })
  await expect(quantityOf(PRODUCT_A.title)).toHaveValue('3')
  await expect(quantityOf(PRODUCT_B.title)).toHaveValue('1')
  await expect(quantityOf(PRODUCT_C.title)).toHaveValue('1')
  await expect(page.getByRole('spinbutton')).toHaveCount(3)
  await expect(page.getByText('1 article de votre compte a été ajouté à votre panier.')).toBeVisible()

  // À partir d'ici, clavier uniquement.
  await page.getByRole('button', { name: 'Continuer' }).focus()
  await page.keyboard.press('Enter')

  await expectStep(page, 3, 'Coordonnées')
  await expect(page.getByLabel('Nom complet')).toHaveValue('Emily Johnson')
  await typeInNextField(page, 'Nom complet', 'Emily Johnson')
  await typeInNextField(page, 'Adresse', '12 rue de la Paix')
  await typeInNextField(page, 'Code postal', '10000')
  await typeInNextField(page, 'Ville', 'Troyes')
  await typeInNextField(page, 'Téléphone', '06 12 34 56 78')
  await page.keyboard.press('Enter')

  await expectStep(page, 4, 'Livraison et paiement')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'Carte' })).toBeFocused()
  await page.keyboard.press('Space')

  const order = page.waitForRequest('**/carts/add')
  await page.route('**/carts/add', route => route.fulfill({ status: 201, json: { id: 51 } }))
  await page.keyboard.press('Enter')
  expect((await order).postDataJSON()).toEqual({
    userId: 1,
    products: [{ id: 1, quantity: 3 }, { id: 2, quantity: 1 }, { id: 3, quantity: 1 }],
  })

  await expectStep(page, 5, 'Confirmation')
  await expect(page.getByText(/Numéro de commande : CS-51-[0-9A-Z]+/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Panier, 0 article' })).toBeVisible()
})

test('le bouton précédent du navigateur et « Retour » gardent les données saisies', async ({ page }) => {
  await reachCheckout(page)
  await page.getByRole('button', { name: 'Continuer' }).click()

  await expectStep(page, 3, 'Coordonnées')
  await page.getByLabel('Adresse').fill('12 rue de la Paix')
  await page.getByLabel('Code postal').fill('10000')
  await page.getByLabel('Ville').fill('Troyes')
  await page.getByLabel('Téléphone').fill('06 12 34 56 78')
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expectStep(page, 4, 'Livraison et paiement')

  await page.goBack()
  await expectStep(page, 3, 'Coordonnées')
  await expect(page.getByLabel('Ville')).toHaveValue('Troyes')

  await page.goForward()
  await expectStep(page, 4, 'Livraison et paiement')
  await page.getByRole('radio', { name: 'Virement' }).check()

  await page.getByRole('button', { name: 'Retour' }).click()
  await expectStep(page, 3, 'Coordonnées')
  await expect(page.getByLabel('Code postal')).toHaveValue('10000')

  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByRole('radio', { name: 'Virement' })).toBeChecked()
})

test('envoi de la commande impossible : l’erreur est annoncée et le panier est gardé', async ({ page }) => {
  await reachCheckout(page)
  await page.route('**/carts/add', route => route.fulfill({ status: 503, json: { message: 'Service unavailable' } }))
  await page.getByRole('button', { name: 'Continuer' }).click()

  await page.getByLabel('Adresse').fill('12 rue de la Paix')
  await page.getByLabel('Code postal').fill('10000')
  await page.getByLabel('Ville').fill('Troyes')
  await page.getByLabel('Téléphone').fill('06 12 34 56 78')
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('radio', { name: 'Carte' }).check()
  await page.getByRole('button', { name: 'Confirmer la commande' }).click()

  await expect(page.getByRole('alert').filter({ hasText: 'La commande n’a pas pu être envoyée.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Panier, 5 articles' })).toBeVisible()
})
