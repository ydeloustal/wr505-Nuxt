import { z } from 'zod'
import type { CartItem } from '../types/cart'
import type {
  CheckoutProgress,
  CheckoutStep,
  ShippingDetails,
  ShippingErrors,
  ShippingField,
} from '../types/checkout'
import type { AuthUser } from '../types/dummyjson'

export const CHECKOUT_STEPS: ReadonlyArray<{ step: CheckoutStep, label: string }> = [
  { step: 1, label: 'Panier' },
  { step: 2, label: 'Connexion' },
  { step: 3, label: 'Coordonnées' },
  { step: 4, label: 'Livraison et paiement' },
  { step: 5, label: 'Confirmation' },
]

export const SITE_NAME = 'ChampaShop'

export const stepLabel = (step: CheckoutStep): string => CHECKOUT_STEPS[step - 1]!.label

/** `<title>` d'une étape : « Étape 3 sur 5 – Coordonnées · ChampaShop ». */
export function stepTitle(step: CheckoutStep): string {
  return `Étape ${step} sur ${CHECKOUT_STEPS.length} – ${stepLabel(step)} · ${SITE_NAME}`
}

/** Lit le paramètre `?etape=` : un entier de 1 à 5, sinon l'étape 1. */
export function parseStep(raw: unknown): CheckoutStep {
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(value) && value >= 1 && value <= 5 ? (value as CheckoutStep) : 1
}

/** Étape la plus avancée que l'utilisateur peut atteindre avec ce qu'il a déjà rempli. */
export function furthestStep(progress: CheckoutProgress): CheckoutStep {
  if (progress.orderNumber) return 5
  if (!progress.hasItems) return 1
  if (!progress.isAuthenticated) return 2
  if (!progress.shippingConfirmed) return 3
  return 4
}

/**
 * Étape réellement affichée pour une étape demandée dans l'URL : on ne saute jamais une étape
 * incomplète, la confirmation n'existe qu'une fois la commande passée, et une commande passée ne
 * se modifie plus. L'étape 2 (connexion) est franchie d'office quand l'utilisateur est connecté.
 */
export function resolveStep(requested: CheckoutStep, progress: CheckoutProgress): CheckoutStep {
  if (progress.orderNumber) return 5
  // Sans commande passée, l'étape la plus avancée est la 4 : la confirmation reste inaccessible.
  const step = Math.min(requested, furthestStep(progress)) as CheckoutStep
  return step === 2 && progress.isAuthenticated ? 3 : step
}

const POSTAL_CODE = /^\d{5}$/
// Chiffres, espaces, points, tirets et « + » initial ; au moins 10 chiffres.
const PHONE = /^\+?[\d\s.\-()]+$/

export const shippingSchema = z.object({
  fullName: z.string().trim().min(2, 'Indiquez votre nom complet.'),
  address: z.string().trim().min(5, 'Indiquez votre adresse (numéro et rue).'),
  postalCode: z.string().trim().regex(POSTAL_CODE, 'Le code postal doit contenir 5 chiffres.'),
  city: z.string().trim().min(2, 'Indiquez votre ville.'),
  phone: z
    .string()
    .trim()
    .regex(PHONE, 'Le téléphone ne doit contenir que des chiffres, espaces, points ou tirets.')
    .refine(value => value.replace(/\D/g, '').length >= 10, 'Le téléphone doit contenir au moins 10 chiffres.'),
})

/** Valide les coordonnées : premier message de chaque champ en erreur, dans l'ordre du formulaire. */
export function validateShipping(details: ShippingDetails): ShippingErrors {
  const result = shippingSchema.safeParse(details)
  if (result.success) return {}

  const errors: ShippingErrors = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0] as ShippingField
    errors[field] ??= issue.message
  }
  return errors
}

export const emptyShipping = (): ShippingDetails => ({ fullName: '', address: '', postalCode: '', city: '', phone: '' })

/** Coordonnées pré-remplies depuis /auth/me ; les champs déjà saisis ne sont jamais écrasés. */
export function prefillShipping(current: ShippingDetails, user: AuthUser | null): ShippingDetails {
  if (!user) return current
  const fromUser: ShippingDetails = {
    fullName: `${user.firstName} ${user.lastName}`.trim(),
    address: user.address?.address ?? '',
    postalCode: user.address?.postalCode ?? '',
    city: user.address?.city ?? '',
    phone: user.phone ?? '',
  }
  return {
    fullName: current.fullName || fromUser.fullName,
    address: current.address || fromUser.address,
    postalCode: current.postalCode || fromUser.postalCode,
    city: current.city || fromUser.city,
    phone: current.phone || fromUser.phone,
  }
}

/** Corps de POST /carts/add. */
export function buildOrderPayload(userId: number, items: CartItem[]) {
  return {
    userId,
    products: items.map(item => ({ id: item.productId, quantity: item.quantity })),
  }
}

/**
 * Numéro de commande affiché : DummyJSON renvoie toujours le même id de panier (rien n'est
 * enregistré), on le complète avec l'horodatage pour obtenir un numéro distinct à chaque commande.
 */
export function buildOrderNumber(cartId: number, now: Date): string {
  return `CS-${cartId}-${now.getTime().toString(36).toUpperCase()}`
}
