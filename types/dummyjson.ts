/** Avis tel que renvoyé par l'API. L'e-mail est une donnée personnelle : voir `Review`. */
export interface ReviewResponse {
  rating: number
  comment: string
  date: string
  reviewerName: string
  reviewerEmail: string
}

/** Avis utilisé dans l'application, sans l'e-mail : l'afficher par erreur ne compile pas. */
export type Review = Omit<ReviewResponse, 'reviewerEmail'>

export interface ProductDimensions {
  width: number
  height: number
  depth: number
}

export interface Product {
  id: number
  title: string
  description: string
  category: string
  price: number
  discountPercentage: number
  rating: number
  stock: number
  tags: string[]
  brand?: string
  sku: string
  weight: number
  dimensions: ProductDimensions
  warrantyInformation: string
  shippingInformation: string
  availabilityStatus: string
  reviews: Review[]
  returnPolicy: string
  minimumOrderQuantity: number
  thumbnail: string
  images: string[]
}

/** Réponse brute de `GET /products/{id}`, à convertir avec `toProduct` avant tout affichage. */
export type ProductResponse = Omit<Product, 'reviews'> & { reviews: ReviewResponse[] }

/** Champs nécessaires à la liste du catalogue : évite de charger les avis, images, etc. */
export type ProductSummary = Pick<
  Product,
  'id' | 'title' | 'price' | 'rating' | 'discountPercentage' | 'category' | 'thumbnail' | 'stock'
>

/** Champs affichés dans le tableau du comparateur (`/comparer`). */
export type CompareProduct = Pick<
  Product,
  | 'id'
  | 'title'
  | 'price'
  | 'discountPercentage'
  | 'rating'
  | 'stock'
  | 'category'
  | 'brand'
  | 'thumbnail'
  | 'availabilityStatus'
  | 'weight'
  | 'dimensions'
  | 'warrantyInformation'
  | 'shippingInformation'
  | 'returnPolicy'
>

export interface ProductsResponse<T = Product> {
  products: T[]
  total: number
  skip: number
  limit: number
}

export interface Category {
  slug: string
  name: string
  url: string
}

export interface UserAddress {
  address: string
  city: string
  state: string
  stateCode: string
  postalCode: string
  country: string
}

/** Utilisateur DummyJSON tel que renvoyé par /auth/login et /auth/me (seul /auth/me a l'adresse et le téléphone). */
export interface AuthUser {
  id: number
  username: string
  email: string
  firstName: string
  lastName: string
  gender: string
  image: string
  phone?: string
  address?: UserAddress
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export type AuthLoginResponse = AuthUser & AuthTokens

/** Ligne d'un panier DummyJSON : ni catégorie ni stock, à compléter avec /products/{id}. */
export interface CartProduct {
  id: number
  title: string
  price: number
  quantity: number
  total: number
  discountPercentage: number
  discountedTotal: number
  thumbnail: string
}

export interface Cart {
  id: number
  products: CartProduct[]
  total: number
  discountedTotal: number
  userId: number
  totalProducts: number
  totalQuantity: number
}

/** Réponse de GET /carts/user/{id}. */
export interface UserCartsResponse {
  carts: Cart[]
  total: number
  skip: number
  limit: number
}

/** Réponse de POST /carts/add (le panier créé). */
export type AddCartResponse = Cart
