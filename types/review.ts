export type ReviewSort = 'date_desc' | 'date_asc' | 'note_desc' | 'note_asc'

export type RatingValue = 1 | 2 | 3 | 4 | 5

export interface RatingShare {
  count: number
  /** Pourcentage entier : les cinq parts totalisent toujours 100 (ou 0 sans aucun avis). */
  percent: number
}

export type RatingDistribution = Record<RatingValue, RatingShare>

/** Tri et filtre de la section « Avis clients », tels que lus dans l'URL. */
export interface ReviewFilters {
  sort: ReviewSort
  /** Notes affichées ; une liste vide affiche tous les avis. */
  ratings: RatingValue[]
}
