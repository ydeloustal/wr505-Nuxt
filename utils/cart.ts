import type { CartItem } from '../types/cart'

/** Champs produit nécessaires pour construire une ligne de panier (catégorie et stock compris). */
export interface CartProductInfo {
  id: number
  title: string
  thumbnail?: string
  category: string
  price: number
  stock: number
}

const capToStock = (quantity: number, stock: number): number => Math.max(Math.min(quantity, stock), 0)

/**
 * Fusionne le panier invité et celui du compte à la connexion.
 * - Produit présent des deux côtés : la plus grande des deux quantités, plafonnée au stock.
 * - Produit présent d'un seul côté : conservé, plafonné au stock.
 * `stockById` donne le stock à jour ; à défaut, le stock connu de la ligne est utilisé. Les lignes
 * du panier invité restent en tête, celles du compte suivent. Les lignes sans stock sont écartées.
 * Ne modifie aucun des tableaux reçus.
 */
export function mergeCarts(guest: CartItem[], account: CartItem[], stockById: Record<number, number>): CartItem[] {
  const merged: CartItem[] = []

  for (const line of [...guest, ...account]) {
    const stock = stockById[line.productId] ?? line.stock
    const existing = merged.find(item => item.productId === line.productId)

    if (existing) {
      existing.quantity = capToStock(Math.max(existing.quantity, line.quantity), stock)
    }
    else {
      merged.push({ ...line, stock, quantity: capToStock(line.quantity, stock) })
    }
  }

  return merged.filter(item => item.quantity > 0)
}

/** Nombre de produits du compte absents du panier invité : ce que la fusion a ajouté. */
export function countAddedFromAccount(guest: CartItem[], merged: CartItem[]): number {
  return merged.filter(item => !guest.some(line => line.productId === item.productId)).length
}

/** Message annoncé après la fusion, ou `null` quand le compte n'a rien apporté. */
export function describeMerge(added: number): string | null {
  if (added <= 0) return null
  return added === 1
    ? '1 article de votre compte a été ajouté à votre panier.'
    : `${added} articles de votre compte ont été ajoutés à votre panier.`
}

/** Ligne de panier construite à partir des informations produit (prix converti en centimes). */
export function toCartItem(product: CartProductInfo, quantity: number): CartItem {
  return {
    productId: product.id,
    title: product.title,
    thumbnail: product.thumbnail,
    category: product.category,
    unitPriceCents: Math.round(product.price * 100),
    quantity,
    stock: product.stock,
  }
}
