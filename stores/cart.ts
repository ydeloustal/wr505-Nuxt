import { defineStore } from 'pinia'
import type { ComputedRef, Ref } from 'vue'
import { useAuthStore } from '~~/stores/auth'
import type { CartItem } from '~~/types/cart'
import type { UserCartsResponse } from '~~/types/dummyjson'
import { type CartProductInfo, countAddedFromAccount, describeMerge, mergeCarts, toCartItem } from '~~/utils/cart'
import { computeCart, type CartLine, type CartSummary } from '~~/utils/promotions'

export type { CartItem }

// Champs relus pour chaque produit à fusionner : les paniers DummyJSON n'ont ni catégorie (utile au
// moteur de promotions) ni stock (utile au plafond).
const PRODUCT_FIELDS = 'id,title,thumbnail,category,price,stock'

interface PersistedCart {
  items: CartItem[]
  promoCode?: string
}

// Un panier "invité" (navigation sans connexion) et un panier par utilisateur connecté (clé :
// son id DummyJSON) : se connecter verse le panier invité dans celui du compte, se déconnecter
// affiche un panier invité vide (jamais celui du compte précédent), et se reconnecter avec le même
// compte retrouve son panier.
interface CartCookiePayload {
  guest: PersistedCart
  byUser: Record<string, PersistedCart>
}

/** Produit à ajouter au panier, tel que fourni par le catalogue ou la fiche. */
interface ProductToAdd {
  id: number
  title: string
  thumbnail?: string
  category: string
  price: number
  stock: number
}

interface CartStore {
  items: Ref<CartItem[]>
  promoCode: Ref<string | undefined>
  stockMessage: Ref<string | null>
  mergeMessage: Ref<string | null>
  summary: ComputedRef<CartSummary>
  itemCount: ComputedRef<number>
  addItem: (product: ProductToAdd, quantity?: number) => void
  setQuantity: (productId: number, quantity: number) => void
  removeItem: (productId: number) => void
  setPromoCode: (code: string) => void
  clearCart: () => void
}

const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

const emptyBucket = (): PersistedCart => ({ items: [], promoCode: undefined })

// Un panier lu depuis le cookie n'est jamais garanti d'avoir la forme attendue : un bucket présent
// mais sans tableau `items` valide (cookie tronqué, écrit par une version antérieure du code, édité
// à la main...) doit devenir un panier vide plutôt que laisser passer un `items` manquant, qui ferait
// planter tout appel à `.reduce`/`.find` en aval.
const normalizeBucket = (value: Partial<PersistedCart> | null | undefined): PersistedCart => ({
  items: Array.isArray(value?.items) ? value.items : [],
  promoCode: value?.promoCode,
})

// Tolère un cookie au format précédent (plat, sans partition par utilisateur) : il devient le
// panier invité au lieu de faire planter la lecture.
const normalizeCookie = (value: Partial<CartCookiePayload & PersistedCart> | null | undefined): CartCookiePayload => {
  if (value && Array.isArray(value.items)) {
    return { guest: normalizeBucket(value), byUser: {} }
  }
  return { guest: normalizeBucket(value?.guest), byUser: value?.byUser ?? {} }
}

const toCartLines = (items: CartItem[]): CartLine[] =>
  items.map(({ productId, category, unitPriceCents, quantity }) => ({
    productId,
    category,
    unitPriceCents,
    quantity,
  }))

export const useCartStore = defineStore('cart', (): CartStore => {
  const auth = useAuthStore()

  // On ne persiste que les champs nécessaires au calcul et à l'affichage de la ligne
  // (pas la description, les images ou les avis du produit) pour rester loin de la
  // limite de 4 Ko d'un cookie.
  const cartCookie = useCookie<CartCookiePayload>('cart', {
    default: () => ({ guest: emptyBucket(), byUser: {} }),
    maxAge: CART_COOKIE_MAX_AGE,
    sameSite: 'lax',
  })

  // Clé du panier actif : celui du compte connecté, ou le panier invité sinon.
  const bucketKey = computed(() => (auth.user ? String(auth.user.id) : null))

  const readActiveBucket = (): PersistedCart => {
    const cookie = normalizeCookie(cartCookie.value)
    return bucketKey.value ? normalizeBucket(cookie.byUser[bucketKey.value]) : cookie.guest
  }

  const { public: { apiBase } } = useRuntimeConfig()

  /** Écrit le panier du compte et vide le panier invité (il ne doit pas être refusionné). */
  const writeAccountBucket = (key: string, merged: PersistedCart) => {
    const cookie = normalizeCookie(cartCookie.value)
    cartCookie.value = { guest: emptyBucket(), byUser: { ...cookie.byUser, [key]: merged } }
  }

  // Store créé alors que l'utilisateur est déjà connecté avec un panier invité en attente (rendu
  // serveur) : fusion locale immédiate, avec le stock connu de chaque ligne.
  const adoptGuestCart = () => {
    const key = bucketKey.value
    const cookie = normalizeCookie(cartCookie.value)
    if (!key || !cookie.guest.items.length) return

    const account = normalizeBucket(cookie.byUser[key])
    writeAccountBucket(key, {
      items: mergeCarts(cookie.guest.items, account.items, {}),
      promoCode: account.promoCode ?? cookie.guest.promoCode,
    })
  }

  /** Panier enregistré côté DummyJSON (GET /carts/user/{id}), toutes ses lignes réunies. */
  const fetchAccountCart = async (userId: number): Promise<Map<number, number>> => {
    const response = await $fetch<UserCartsResponse>(`/carts/user/${userId}`, { baseURL: apiBase })
    const quantities = new Map<number, number>()
    for (const product of response.carts.flatMap(cart => cart.products)) {
      quantities.set(product.id, Math.max(quantities.get(product.id) ?? 0, product.quantity))
    }
    return quantities
  }

  /** Catégorie, prix et stock à jour, en parallèle ; un produit introuvable est ignoré. */
  const fetchProducts = async (ids: number[]): Promise<CartProductInfo[]> => {
    const results = await Promise.all(
      ids.map(id =>
        $fetch<CartProductInfo>(`/products/${id}`, { baseURL: apiBase, query: { select: PRODUCT_FIELDS } })
          .catch(() => null),
      ),
    )
    return results.filter((product): product is CartProductInfo => product !== null)
  }

  /**
   * Connexion : fusionne le panier invité avec celui du compte (panier DummyJSON + panier déjà
   * mémorisé pour ce compte sur ce navigateur). Plus grande quantité de chaque côté, plafonnée au
   * stock relu à l'API ; un message annoncé résume ce que le compte a ajouté. Si l'API du panier
   * échoue, la fusion se fait avec le seul panier mémorisé : l'utilisateur ne perd rien.
   */
  const mergeOnLogin = async (userId: number) => {
    const key = String(userId)
    const cookie = normalizeCookie(cartCookie.value)
    const guest = cookie.guest
    const remembered = normalizeBucket(cookie.byUser[key])

    let accountItems = remembered.items
    let stockById: Record<number, number> = {}

    try {
      const remote = await fetchAccountCart(userId)
      const ids = [...new Set([...guest.items, ...remembered.items].map(item => item.productId).concat([...remote.keys()]))]
      const products = await fetchProducts(ids)
      stockById = Object.fromEntries(products.map(product => [product.id, product.stock]))

      const remoteItems = products
        .filter(product => remote.has(product.id))
        .map(product => toCartItem(product, remote.get(product.id)!))
      accountItems = mergeCarts(remembered.items, remoteItems, stockById)
    }
    catch {
      // Panier distant indisponible : on garde la fusion locale.
    }

    // L'utilisateur a pu se déconnecter pendant les appels : ne rien écrire dans un autre panier.
    if (bucketKey.value !== key) return

    const merged = mergeCarts(guest.items, accountItems, stockById)
    writeAccountBucket(key, { items: merged, promoCode: remembered.promoCode ?? guest.promoCode })
    items.value = merged
    promoCode.value = remembered.promoCode ?? guest.promoCode
    mergeMessage.value = describeMerge(countAddedFromAccount(guest.items, merged))
  }

  // Couvre aussi le cas où le store est créé alors que l'utilisateur est déjà connecté.
  adoptGuestCart()

  const items = ref<CartItem[]>(readActiveBucket().items)
  const promoCode = ref<string | undefined>(readActiveBucket().promoCode)
  const stockMessage = ref<string | null>(null)
  // Résumé de la fusion annoncé par la région `aria-live` de l'application.
  const mergeMessage = ref<string | null>(null)

  const persist = () => {
    const cookie = normalizeCookie(cartCookie.value)
    const bucket = { items: items.value, promoCode: promoCode.value }

    cartCookie.value = bucketKey.value
      ? { ...cookie, byUser: { ...cookie.byUser, [bucketKey.value]: bucket } }
      : { ...cookie, guest: bucket }
  }

  // Connexion / déconnexion : on recharge le panier du compte désormais actif au lieu de garder
  // affiché celui du compte précédent (ou du panier invité).
  watch(bucketKey, async (key, previous) => {
    const bucket = readActiveBucket()
    items.value = bucket.items
    promoCode.value = bucket.promoCode
    stockMessage.value = null
    mergeMessage.value = null

    // Invité → connecté : fusion avec le panier du compte.
    if (key && !previous && auth.user) await mergeOnLogin(auth.user.id)
  })

  const summary = computed(() => computeCart(toCartLines(items.value), promoCode.value))
  const itemCount = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))

  function addItem(product: ProductToAdd, quantity = 1): void {
    const unitPriceCents = Math.round(product.price * 100)
    const existing = items.value.find((item) => item.productId === product.id)
    const currentQuantity = existing?.quantity ?? 0
    const allowed = Math.max(product.stock - currentQuantity, 0)
    const applied = Math.min(quantity, allowed)

    stockMessage.value =
      applied < quantity
        ? `Stock insuffisant pour « ${product.title} » : ${product.stock} unité(s) disponible(s).`
        : null

    if (applied <= 0) return

    if (existing) {
      existing.quantity += applied
      existing.stock = product.stock
    } else {
      items.value.push({
        productId: product.id,
        title: product.title,
        thumbnail: product.thumbnail,
        category: product.category,
        unitPriceCents,
        quantity: applied,
        stock: product.stock,
      })
    }

    persist()
  }

  function setQuantity(productId: number, quantity: number): void {
    const item = items.value.find((entry) => entry.productId === productId)
    if (!item) return

    if (quantity <= 0) {
      removeItem(productId)
      return
    }

    if (quantity > item.stock) {
      item.quantity = item.stock
      stockMessage.value = `Stock insuffisant pour « ${item.title} » : ${item.stock} unité(s) disponible(s).`
    } else {
      item.quantity = quantity
      stockMessage.value = null
    }

    persist()
  }

  function removeItem(productId: number): void {
    items.value = items.value.filter((item) => item.productId !== productId)
    persist()
  }

  function setPromoCode(code: string): void {
    promoCode.value = code.trim() || undefined
    persist()
  }

  function clearCart(): void {
    items.value = []
    promoCode.value = undefined
    stockMessage.value = null
    persist()
  }

  return {
    items,
    promoCode,
    stockMessage,
    mergeMessage,
    summary,
    itemCount,
    addItem,
    setQuantity,
    removeItem,
    setPromoCode,
    clearCart,
  }
})
