/**
 * Lighthouse sur les 5 étapes du tunnel de commande (navigation, mobile, build de production).
 *
 * Ces pages demandent une session, un panier et une saisie : on les fournit par cookies. Le compte
 * est simulé par une petite API locale, aucun identifiant n'est envoyé à DummyJSON.
 * Écrit un rapport par étape dans docs/lighthouse et échoue si un score est sous 95.
 */
import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { chromium } from '@playwright/test'
import lighthouse from 'lighthouse'

const API_PORT = 4010
const SITE_PORT = 4174
const DEBUG_PORT = 9333
const SITE = `http://localhost:${SITE_PORT}`
const MIN_SCORE = 95

const USER = {
  id: 1, username: 'demo', email: 'demo@example.com', firstName: 'Emily', lastName: 'Johnson', gender: 'female', image: '',
  phone: '03 25 00 00 00', address: { address: '12 rue de la Paix', city: 'Troyes', postalCode: '10000' },
}
const ITEM = { productId: 1, title: 'Essence Mascara Lash Princess', category: 'beauty', unitPriceCents: 999, quantity: 2, stock: 99 }
const SHIPPING = { fullName: 'Emily Johnson', address: '12 rue de la Paix', postalCode: '10000', city: 'Troyes', phone: '0325000000' }

const session = { accessToken: 'jeton-de-test', refreshToken: 'jeton-de-test' }
const cart = { cart: { guest: { items: [] }, byUser: { 1: { items: [ITEM] } } } }
const draft = overrides => ({
  checkout: { userId: 1, shipping: SHIPPING, shippingConfirmed: true, payment: null, orderNumber: null, ...overrides },
})

const STEPS = [
  { step: 1, path: '/commande', title: 'Étape 1', cookies: { ...session, ...cart } },
  // Étape 2 : un invité qui ouvre /commande est redirigé vers cette page.
  { step: 2, path: '/connexion?redirect=/commande', title: 'Connexion', cookies: {} },
  { step: 3, path: '/commande?etape=3', title: 'Étape 3', cookies: { ...session, ...cart } },
  { step: 4, path: '/commande?etape=4', title: 'Étape 4', cookies: { ...session, ...cart, ...draft() } },
  { step: 5, path: '/commande?etape=5', title: 'Étape 5', cookies: { ...session, ...draft({ payment: 'card', orderNumber: 'CS-51-TEST' }) } },
]

const toCookies = values => Object.entries(values).map(([name, value]) => ({
  name,
  value: encodeURIComponent(typeof value === 'string' ? value : JSON.stringify(value)),
  url: SITE,
}))

const api = createServer((request, response) => {
  const known = request.url === '/auth/me'
  response.writeHead(request.method === 'OPTIONS' ? 204 : known ? 200 : 404, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*, Authorization',
  })
  response.end(known && request.method === 'GET' ? JSON.stringify(USER) : undefined)
}).listen(API_PORT)

const site = spawn('node', ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(SITE_PORT), NUXT_PUBLIC_API_BASE: `http://localhost:${API_PORT}` },
  stdio: 'inherit',
})

const waitForSite = async () => {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await fetch(`${SITE}/connexion`).then(response => response.ok, () => false)) return
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error('Le site ne répond pas : lancer `npm run build` avant.')
}

let context
try {
  await waitForSite()
  // Contexte persistant : Lighthouse ouvre ses onglets dans le même profil, donc avec ces cookies.
  context = await chromium.launchPersistentContext('', {
    channel: process.env.PLAYWRIGHT_CHANNEL,
    args: [`--remote-debugging-port=${DEBUG_PORT}`],
  })

  for (const { step, path, title, cookies } of STEPS) {
    const setCookies = async () => {
      await context.clearCookies()
      await context.addCookies(toCookies(cookies))
    }

    // Vérifie qu'on mesure bien l'étape voulue, et pas une redirection.
    await setCookies()
    const page = await context.newPage()
    await page.goto(SITE + path, { waitUntil: 'networkidle' })
    const actual = await page.title()
    if (!actual.startsWith(title)) throw new Error(`Étape ${step} : page inattendue « ${actual} » (${page.url()})`)
    await page.close()

    await setCookies()
    const { lhr, report } = await lighthouse(SITE + path, {
      port: DEBUG_PORT,
      output: 'html',
      onlyCategories: ['accessibility'],
      disableStorageReset: true,
      logLevel: 'error',
    })
    if (lhr.finalDisplayedUrl !== SITE + path) throw new Error(`Étape ${step} : redirigée vers ${lhr.finalDisplayedUrl}`)

    const score = Math.round((lhr.categories.accessibility.score ?? 0) * 100)
    await writeFile(`docs/lighthouse/tunnel-etape-${step}.html`, report)
    console.log(`Étape ${step} ${path} : ${score}`)
    if (score < MIN_SCORE) {
      process.exitCode = 1
      const failed = Object.values(lhr.audits).filter(audit => audit.score === 0).map(audit => audit.id)
      console.error(`  sous ${MIN_SCORE} : ${failed.join(', ')}`)
    }
  }
} finally {
  await context?.close()
  site.kill()
  api.close()
}
