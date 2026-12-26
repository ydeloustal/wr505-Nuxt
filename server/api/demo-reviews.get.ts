import type { Review } from '~~/types/dummyjson'
import reviews from '~~/tests/fixtures/reviews.json'
import { toPublicReview } from '~~/utils/reviews'

/**
 * Avis de démonstration (NUXT_PUBLIC_DEMO_REVIEWS=true). Le jeu de données reste côté serveur :
 * importé dans la page, il serait publié avec ses e-mails dans le JavaScript du site.
 */
export default defineEventHandler((event): Review[] => {
  if (!useRuntimeConfig(event).public.demoReviews) throw createError({ statusCode: 404 })
  return reviews.map(toPublicReview)
})
