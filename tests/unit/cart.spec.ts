import { describe, expect, it } from 'vitest'
import type { CartItem } from '../../types/cart'
import { countAddedFromAccount, describeMerge, mergeCarts, toCartItem } from '../../utils/cart'

const line = (productId: number, quantity: number, stock = 10): CartItem => ({
  productId,
  title: `Produit ${productId}`,
  category: 'beauty',
  unitPriceCents: 1000,
  quantity,
  stock,
})

describe('mergeCarts', () => {
  it('reprend le panier invité quand le panier du compte est vide', () => {
    expect(mergeCarts([line(1, 2), line(2, 1)], [], {})).toEqual([line(1, 2), line(2, 1)])
  })

  it('reprend le panier du compte quand le panier invité est vide', () => {
    expect(mergeCarts([], [line(1, 2)], {})).toEqual([line(1, 2)])
  })

  it('garde la plus grande des deux quantités pour un produit présent des deux côtés', () => {
    expect(mergeCarts([line(1, 2)], [line(1, 3)], {})).toEqual([line(1, 3)])
    expect(mergeCarts([line(1, 5)], [line(1, 3)], {})).toEqual([line(1, 5)])
  })

  it('conserve les produits présents d’un seul côté, invité en tête', () => {
    expect(mergeCarts([line(1, 2), line(2, 1)], [line(1, 3), line(3, 1)], {})).toEqual([line(1, 3), line(2, 1), line(3, 1)])
  })

  it('plafonne la quantité au stock donné par stockById', () => {
    expect(mergeCarts([line(1, 4)], [line(1, 6)], { 1: 5 })).toEqual([line(1, 5, 5)])
    expect(mergeCarts([], [line(2, 8)], { 2: 3 })).toEqual([line(2, 3, 3)])
  })

  it('écarte un produit dont le stock est épuisé', () => {
    expect(mergeCarts([line(1, 2)], [line(2, 1)], { 1: 0 })).toEqual([line(2, 1)])
  })

  it('ne modifie pas les tableaux reçus', () => {
    const guest = [line(1, 2)]
    const account = [line(1, 3)]
    mergeCarts(guest, account, { 1: 1 })
    expect(guest).toEqual([line(1, 2)])
    expect(account).toEqual([line(1, 3)])
  })

  it('reproduit le scénario du sujet : A × 2 + B × 1 invité, A × 3 + C × 1 compte', () => {
    const merged = mergeCarts([line(1, 2), line(2, 1)], [line(1, 3), line(3, 1)], { 1: 10, 2: 10, 3: 10 })
    expect(merged.map(item => [item.productId, item.quantity])).toEqual([[1, 3], [2, 1], [3, 1]])
  })
})

describe('countAddedFromAccount', () => {
  it('compte les produits du compte absents du panier invité', () => {
    const guest = [line(1, 2), line(2, 1)]
    expect(countAddedFromAccount(guest, mergeCarts(guest, [line(1, 3), line(3, 1), line(4, 1)], {}))).toBe(2)
    expect(countAddedFromAccount(guest, guest)).toBe(0)
  })
})

describe('describeMerge', () => {
  it('accorde le message au nombre d’articles ajoutés', () => {
    expect(describeMerge(0)).toBeNull()
    expect(describeMerge(1)).toBe('1 article de votre compte a été ajouté à votre panier.')
    expect(describeMerge(2)).toBe('2 articles de votre compte ont été ajoutés à votre panier.')
  })
})

describe('toCartItem', () => {
  it('convertit le prix en centimes et garde catégorie et stock', () => {
    expect(toCartItem({ id: 7, title: 'Rouge', category: 'beauty', price: 9.99, stock: 4 }, 2)).toEqual({
      productId: 7,
      title: 'Rouge',
      thumbnail: undefined,
      category: 'beauty',
      unitPriceCents: 999,
      quantity: 2,
      stock: 4,
    })
  })
})
