import { describe, expect, it } from 'vitest'
import type { CartItem } from '../../types/cart'
import type { CheckoutProgress, ShippingDetails } from '../../types/checkout'
import type { AuthUser } from '../../types/dummyjson'
import {
  buildOrderNumber,
  buildOrderPayload,
  CHECKOUT_STEPS,
  emptyShipping,
  furthestStep,
  parseStep,
  prefillShipping,
  resolveStep,
  stepTitle,
  validateShipping,
} from '../../utils/checkout'

const progress = (overrides: Partial<CheckoutProgress> = {}): CheckoutProgress => ({
  hasItems: true,
  isAuthenticated: true,
  shippingConfirmed: false,
  payment: null,
  orderNumber: null,
  ...overrides,
})

const valid: ShippingDetails = {
  fullName: 'Emily Johnson',
  address: '626 Main Street',
  postalCode: '29112',
  city: 'Phoenix',
  phone: '+81 965-431-3024',
}

describe('stepTitle', () => {
  it('suit le format du sujet', () => {
    expect(stepTitle(3)).toBe('Étape 3 sur 5 – Coordonnées · ChampaShop')
    expect(CHECKOUT_STEPS).toHaveLength(5)
  })
})

describe('parseStep', () => {
  it('lit un entier de 1 à 5, sinon renvoie 1', () => {
    expect(parseStep('3')).toBe(3)
    expect(parseStep(['4'])).toBe(4)
    expect(parseStep('0')).toBe(1)
    expect(parseStep('6')).toBe(1)
    expect(parseStep('2.5')).toBe(1)
    expect(parseStep(undefined)).toBe(1)
  })
})

describe('furthestStep et resolveStep', () => {
  it('bloque à l’étape 1 sans article', () => {
    expect(furthestStep(progress({ hasItems: false }))).toBe(1)
    expect(resolveStep(4, progress({ hasItems: false }))).toBe(1)
  })

  it('bloque à l’étape 2 pour un invité', () => {
    expect(resolveStep(3, progress({ isAuthenticated: false }))).toBe(2)
  })

  it('franchit l’étape 2 quand l’utilisateur est connecté', () => {
    expect(resolveStep(2, progress())).toBe(3)
    expect(resolveStep(2, progress({ hasItems: false }))).toBe(1)
  })

  it('n’ouvre l’étape 4 qu’avec des coordonnées validées', () => {
    expect(resolveStep(4, progress())).toBe(3)
    expect(resolveStep(4, progress({ shippingConfirmed: true }))).toBe(4)
  })

  it('n’affiche la confirmation qu’une fois la commande passée', () => {
    expect(resolveStep(5, progress({ shippingConfirmed: true, payment: 'card' }))).toBe(4)
    expect(resolveStep(1, progress({ orderNumber: 'CS-1' }))).toBe(5)
    expect(furthestStep(progress({ orderNumber: 'CS-1' }))).toBe(5)
  })

  it('laisse revenir en arrière', () => {
    expect(resolveStep(1, progress({ shippingConfirmed: true }))).toBe(1)
    expect(resolveStep(3, progress({ shippingConfirmed: true }))).toBe(3)
  })
})

describe('validateShipping', () => {
  it('accepte des coordonnées valides', () => {
    expect(validateShipping(valid)).toEqual({})
  })

  it('renvoie un message en français par champ invalide', () => {
    expect(validateShipping(emptyShipping())).toEqual({
      fullName: 'Indiquez votre nom complet.',
      address: 'Indiquez votre adresse (numéro et rue).',
      postalCode: 'Le code postal doit contenir 5 chiffres.',
      city: 'Indiquez votre ville.',
      phone: 'Le téléphone ne doit contenir que des chiffres, espaces, points ou tirets.',
    })
  })

  it('exige 5 chiffres pour le code postal', () => {
    expect(validateShipping({ ...valid, postalCode: '1000' }).postalCode).toBeDefined()
    expect(validateShipping({ ...valid, postalCode: '75O01' }).postalCode).toBeDefined()
    expect(validateShipping({ ...valid, postalCode: ' 75001 ' }).postalCode).toBeUndefined()
  })

  it('exige au moins 10 chiffres pour le téléphone', () => {
    expect(validateShipping({ ...valid, phone: '06 12' }).phone).toBe('Le téléphone doit contenir au moins 10 chiffres.')
    expect(validateShipping({ ...valid, phone: 'abc' }).phone).toBeDefined()
    expect(validateShipping({ ...valid, phone: '06.12.34.56.78' }).phone).toBeUndefined()
  })
})

describe('prefillShipping', () => {
  const user: AuthUser = {
    id: 1,
    username: 'emilys',
    email: 'e@example.com',
    firstName: 'Emily',
    lastName: 'Johnson',
    gender: 'female',
    image: '',
    phone: '+81 965-431-3024',
    address: { address: '626 Main Street', city: 'Phoenix', state: 'Mississippi', stateCode: 'MS', postalCode: '29112', country: 'United States' },
  }

  it('remplit les champs vides depuis /auth/me', () => {
    expect(prefillShipping(emptyShipping(), user)).toEqual(valid)
  })

  it('n’écrase jamais une saisie', () => {
    expect(prefillShipping({ ...emptyShipping(), city: 'Troyes' }, user).city).toBe('Troyes')
  })

  it('tolère un utilisateur absent ou sans adresse', () => {
    expect(prefillShipping(emptyShipping(), null)).toEqual(emptyShipping())
    expect(prefillShipping(emptyShipping(), { ...user, address: undefined, phone: undefined }).address).toBe('')
  })
})

describe('commande', () => {
  it('construit le corps de POST /carts/add', () => {
    const items: CartItem[] = [{ productId: 3, title: 'A', category: 'beauty', unitPriceCents: 100, quantity: 2, stock: 9 }]
    expect(buildOrderPayload(1, items)).toEqual({ userId: 1, products: [{ id: 3, quantity: 2 }] })
  })

  it('construit un numéro de commande lisible', () => {
    expect(buildOrderNumber(51, new Date(0))).toBe('CS-51-0')
    expect(buildOrderNumber(51, new Date(1_700_000_000_000))).toMatch(/^CS-51-[0-9A-Z]+$/)
  })
})
