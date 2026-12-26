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

  const update = (patch: Partial<ReviewFilters>) => {
    // Les autres paramètres de l'URL sont conservés.
    const { avis_tri: _sort, avis_notes: _ratings, ...rest } = route.query
    return router.push({ query: { ...rest, ...toReviewQuery({ ...filters.value, ...patch }) } })
  }

  return {
    filters,
    setSort: sort => update({ sort }),
    toggle: rating => update({ ratings: toggleRating(filters.value.ratings, rating) }),
    reset: () => update({ ratings: [] }),
  }
}
