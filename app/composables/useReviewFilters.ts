import type { ComputedRef } from 'vue'
import type { RatingValue, ReviewFilters, ReviewSort } from '~~/types/review'
import { parseReviewQuery, toggleRating, toReviewQuery } from '~~/utils/reviewQuery'

interface UseReviewFilters {
  filters: ComputedRef<ReviewFilters>
  setSort: (sort: ReviewSort) => Promise<unknown>
  toggle: (rating: RatingValue) => Promise<unknown>
  reset: () => Promise<unknown>
}

/**
 * Tri et filtre des avis, dont l'URL est la seule source de vérité.
 *
 * Seuls les query params changent : la clé de `useAsyncData` de la fiche (`product-<id>`) reste
 * la même, donc aucun appel réseau, et le routeur de Nuxt garde la position de défilement.
 */
export function useReviewFilters(): UseReviewFilters {
  const route = useRoute()
  const router = useRouter()

  const filters = computed(() => parseReviewQuery(route.query))

  // Une navigation est asynchrone : deux clics très rapprochés liraient la même URL et le premier
  // serait perdu. Chaque changement attend donc la fin du précédent avant de lire l'URL.
  let lastUpdate: Promise<unknown> = Promise.resolve()

  const update = (change: (current: ReviewFilters) => Partial<ReviewFilters>) => {
    lastUpdate = lastUpdate.catch(() => undefined).then(() => {
      // Les autres paramètres de l'URL sont conservés.
      const { avis_tri: _sort, avis_notes: _ratings, ...rest } = route.query
      const next = { ...filters.value, ...change(filters.value) }
      return router.push({ query: { ...rest, ...toReviewQuery(next) } })
    })
    return lastUpdate
  }

  return {
    filters,
    setSort: sort => update(() => ({ sort })),
    toggle: rating => update(({ ratings }) => ({ ratings: toggleRating(ratings, rating) })),
    reset: () => update(() => ({ ratings: [] })),
  }
}
