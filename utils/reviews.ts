import type { Product, ProductResponse, Review, ReviewResponse } from '~~/types/dummyjson'
import type { RatingDistribution, RatingValue, ReviewSort } from '~~/types/review'

/** De la meilleure à la moins bonne : ordre d'affichage de l'histogramme. */
export const RATING_VALUES: readonly RatingValue[] = [5, 4, 3, 2, 1]

const isRatingValue = (rating: number): rating is RatingValue =>
  (RATING_VALUES as readonly number[]).includes(rating)

/**
 * Retire l'adresse e-mail de l'auteur (RGPD). Les champs sont recopiés un par un : un champ
 * ajouté plus tard par l'API ne peut pas arriver dans la page sans être choisi ici.
 */
export const toPublicReview = ({ rating, comment, date, reviewerName }: ReviewResponse): Review =>
  ({ rating, comment, date, reviewerName })

/** Produit tel qu'utilisé par l'application : la réponse de l'API sans les e-mails des avis. */
export const toProduct = (response: ProductResponse): Product =>
  ({ ...response, reviews: (response.reviews ?? []).map(toPublicReview) })

/** Moyenne des avis reçus, ou `null` sans avis (à ne pas confondre avec une note de 0). */
export function computeAverageRating(reviews: Review[]): number | null {
  if (!reviews.length) return null
  return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
}

/**
 * Nombre et pourcentage d'avis pour chaque note.
 *
 * Arrondir chaque part séparément ne donne pas toujours 100 % (trois tiers : 33 + 33 + 33 = 99).
 * On utilise donc la méthode du plus fort reste :
 *  1. chaque pourcentage exact est arrondi à l'entier inférieur ;
 *  2. les points manquants pour atteindre 100 vont, un par un, aux parts qui ont perdu la plus
 *     grande fraction ; à reste égal, la meilleure note passe en premier.
 *
 * Les restes sont calculés en entiers (`count * 100 % total`) pour éviter les erreurs de virgule
 * flottante. Une note hors de 1 à 5 est ignorée.
 */
export function computeRatingDistribution(reviews: Review[]): RatingDistribution {
  const distribution: RatingDistribution = {
    1: { count: 0, percent: 0 },
    2: { count: 0, percent: 0 },
    3: { count: 0, percent: 0 },
    4: { count: 0, percent: 0 },
    5: { count: 0, percent: 0 },
  }

  let total = 0
  for (const { rating } of reviews) {
    if (!isRatingValue(rating)) continue
    distribution[rating].count += 1
    total += 1
  }
  if (total === 0) return distribution

  let missing = 100
  for (const rating of RATING_VALUES) {
    const share = distribution[rating]
    share.percent = Math.floor((share.count * 100) / total)
    missing -= share.percent
  }

  const remainder = (rating: RatingValue) => (distribution[rating].count * 100) % total
  // Le tri est stable : à reste égal, l'ordre de RATING_VALUES (5 → 1) est conservé.
  const byRemainder = [...RATING_VALUES].sort((a, b) => remainder(b) - remainder(a))
  for (const rating of byRemainder.slice(0, missing)) distribution[rating].percent += 1

  return distribution
}

const byNewest = (a: Review, b: Review): number => Date.parse(b.date) - Date.parse(a.date)

const COMPARATORS: Record<ReviewSort, (a: Review, b: Review) => number> = {
  date_desc: byNewest,
  date_asc: (a, b) => byNewest(b, a),
  // À note égale, le plus récent passe en premier, dans les deux sens de tri.
  note_desc: (a, b) => b.rating - a.rating || byNewest(a, b),
  note_asc: (a, b) => a.rating - b.rating || byNewest(a, b),
}

/** Renvoie une copie triée : le tableau reçu n'est pas modifié. */
export function sortReviews(reviews: Review[], sort: ReviewSort): Review[] {
  return [...reviews].sort(COMPARATORS[sort])
}

/** Garde les avis dont la note est dans `ratings` ; une liste vide ne filtre rien. */
export function filterReviews(reviews: Review[], ratings: number[]): Review[] {
  if (!ratings.length) return [...reviews]
  return reviews.filter(review => ratings.includes(review.rating))
}
