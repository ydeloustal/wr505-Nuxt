import type { CheckoutDraft } from '~~/types/checkout'
import { emptyShipping } from '~~/utils/checkout'

const emptyDraft = (): CheckoutDraft => ({
  shipping: emptyShipping(),
  shippingConfirmed: false,
  payment: null,
  orderNumber: null,
})

/**
 * Commande en cours. Gardée dans un cookie de session (lu au rendu serveur, effacé à la fermeture
 * du navigateur) : un rechargement, le bouton « Retour » ou le bouton précédent du navigateur
 * retrouvent les données saisies, et l'étape affichée est la même côté serveur et côté client.
 */
export function useCheckout(): {
  draft: Ref<CheckoutDraft>
  save: () => void
  reset: () => void
} {
  const cookie = useCookie<CheckoutDraft | null>('checkout', { sameSite: 'strict', default: () => null })

  // Cookie absent ou modifié à la main : on repart d'une commande vide.
  const read = (): CheckoutDraft => {
    const value = cookie.value
    if (!value || typeof value !== 'object') return emptyDraft()
    return {
      shipping: { ...emptyShipping(), ...(value.shipping ?? {}) },
      shippingConfirmed: value.shippingConfirmed === true,
      payment: value.payment === 'card' || value.payment === 'transfer' ? value.payment : null,
      orderNumber: typeof value.orderNumber === 'string' ? value.orderNumber : null,
    }
  }

  const draft = useState<CheckoutDraft>('checkout-draft', read)

  const save = () => {
    cookie.value = { ...draft.value, shipping: { ...draft.value.shipping } }
  }

  const reset = () => {
    draft.value = emptyDraft()
    cookie.value = null
  }

  return { draft, save, reset }
}
