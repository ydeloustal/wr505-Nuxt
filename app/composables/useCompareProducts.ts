import type { AsyncData, NuxtError } from '#app'
import type { CompareProduct } from '~~/types/dummyjson'

const COMPARE_FIELDS = [
  'id',
  'title',
  'price',
  'discountPercentage',
  'rating',
  'stock',
  'category',
  'brand',
  'thumbnail',
  'availabilityStatus',
  'weight',
  'dimensions',
  'warrantyInformation',
  'shippingInformation',
  'returnPolicy',
].join(',')

export interface CompareResult {
  id: number
  /** `null` quand le produit n'a pas pu être chargé (introuvable, erreur réseau). */
  product: CompareProduct | null
  /** Vrai quand l'API répond 404 : l'identifiant n'existe pas et doit sortir de l'URL. */
  notFound: boolean
}

/**
 * Charge les produits à comparer en parallèle. `Promise.allSettled` : l'échec d'un produit
 * n'empêche pas l'affichage des autres, il est seulement signalé (`product: null`).
 */
export function useCompareProducts(ids: () => number[]): AsyncData<CompareResult[], NuxtError | undefined> {
  const { public: { apiBase } } = useRuntimeConfig()

  return useAsyncData(
    () => `compare-products:${ids().join(',')}`,
    async (_nuxtApp, { signal }) => {
      const requested = ids()
      const settled = await Promise.allSettled(
        requested.map(id =>
          $fetch<CompareProduct>(`/products/${id}`, { baseURL: apiBase, query: { select: COMPARE_FIELDS }, signal }),
        ),
      )

      return settled.map<CompareResult>((result, index) => ({
        id: requested[index]!,
        product: result.status === 'fulfilled' ? result.value : null,
        notFound: result.status === 'rejected'
          && (result.reason as { statusCode?: number } | null)?.statusCode === 404,
      }))
    },
    { default: () => [] as CompareResult[] },
  )
}
