import type { RatingValue, ReviewFilters, ReviewSort } from '~~/types/review'
import { RATING_VALUES } from './reviews'

export const DEFAULT_REVIEW_SORT: ReviewSort = 'date_desc'

export const REVIEW_SORT_OPTIONS: readonly { value: ReviewSort, label: string }[] = [
  { value: 'date_desc', label: 'Plus récents' },
  { value: 'date_asc', label: 'Plus anciens' },
  { value: 'note_desc', label: 'Meilleure note' },
  { value: 'note_asc', label: 'Moins bonne note' },
]

// Paramètre répété (`?avis_notes=4&avis_notes=5`) : traité comme `4,5`.
const toText = (value: unknown): string => {
  if (Array.isArray(value)) return value.join(',')
  return typeof value === 'string' ? value : ''
}

const sortAscending = (ratings: readonly RatingValue[]): RatingValue[] => [...ratings].sort((a, b) => a - b)

/** Lit `?avis_tri=…&avis_notes=…`. Une valeur inconnue est ignorée, sans casser la page. */
export const parseReviewQuery = (query: Record<string, unknown>): ReviewFilters => {
  const sort = REVIEW_SORT_OPTIONS.find(option => option.value === query.avis_tri)?.value ?? DEFAULT_REVIEW_SORT
  const requested = toText(query.avis_notes).split(',').map(part => part.trim())

  return {
    sort,
    ratings: sortAscending(RATING_VALUES.filter(rating => requested.includes(String(rating)))),
  }
}

/** Inverse de `parseReviewQuery` : n'écrit que ce qui diffère de l'affichage par défaut. */
export const toReviewQuery = ({ sort, ratings }: ReviewFilters): Record<string, string> => {
  const query: Record<string, string> = {}
  if (sort !== DEFAULT_REVIEW_SORT) query.avis_tri = sort
  if (ratings.length) query.avis_notes = sortAscending(ratings).join(',')
  return query
}

/** Ajoute la note au filtre, ou la retire si elle y est déjà. */
export const toggleRating = (ratings: readonly RatingValue[], rating: RatingValue): RatingValue[] =>
  ratings.includes(rating) ? ratings.filter(current => current !== rating) : sortAscending([...ratings, rating])
