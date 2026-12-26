export type CheckoutStep = 1 | 2 | 3 | 4 | 5

export type PaymentMethod = 'card' | 'transfer'

/** Coordonnées de livraison saisies à l'étape 3. */
export interface ShippingDetails {
  fullName: string
  address: string
  postalCode: string
  city: string
  phone: string
}

export type ShippingField = keyof ShippingDetails

/** Messages d'erreur par champ (absent = champ valide). */
export type ShippingErrors = Partial<Record<ShippingField, string>>

/** État de la commande en cours, conservé quand on revient en arrière. */
export interface CheckoutDraft {
  /** Compte à qui appartient la saisie : elle ne doit pas être montrée à un autre utilisateur. */
  userId: number | null
  shipping: ShippingDetails
  /** Faux tant que l'étape 3 n'a pas été validée. */
  shippingConfirmed: boolean
  payment: PaymentMethod | null
  orderNumber: string | null
}

/** Ce qu'il faut savoir pour décider jusqu'où l'utilisateur peut aller. */
export interface CheckoutProgress {
  hasItems: boolean
  isAuthenticated: boolean
  shippingConfirmed: boolean
  payment: PaymentMethod | null
  orderNumber: string | null
}
