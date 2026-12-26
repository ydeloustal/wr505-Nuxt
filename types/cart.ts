/** Ligne du panier persistée dans le cookie `cart` : seulement ce qu'il faut pour l'afficher et la calculer. */
export interface CartItem {
  productId: number
  title: string
  thumbnail?: string
  category: string
  unitPriceCents: number
  quantity: number
  stock: number
}
