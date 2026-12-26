import { describe, expect, it } from 'vitest'
import type { ProductResponse, Review, ReviewResponse } from '../../types/dummyjson'
import type { ReviewSort } from '../../types/review'
import {
  computeAverageRating,
  computeRatingDistribution,
  filterReviews,
  RATING_VALUES,
  sortReviews,
  toProduct,
} from '../../utils/reviews'
import fixture from '../fixtures/reviews.json'

const responses: ReviewResponse[] = fixture

const review = (rating: number, date = '2025-01-01T00:00:00.000Z', reviewerName = 'Test'): Review =>
  ({ rating, comment: 'Commentaire', date, reviewerName })

/** Construit des avis à partir du nombre voulu pour chaque note, de 1 à 5. */
const withCounts = (...counts: number[]): Review[] =>
  counts.flatMap((count, index) => Array.from({ length: count }, () => review(index + 1)))

const percents = (reviews: Review[]): number[] => {
  const distribution = computeRatingDistribution(reviews)
  return RATING_VALUES.map(rating => distribution[rating].percent)
}

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0)

describe('jeu de données reviews.json', () => {
  it('contient au moins 50 avis, toutes les notes et des dates ex æquo', () => {
    expect(responses.length).toBeGreaterThanOrEqual(50)
    expect(new Set(responses.map(({ rating }) => rating))).toEqual(new Set([1, 2, 3, 4, 5]))
    expect(new Set(responses.map(({ date }) => date)).size).toBeLessThan(responses.length)
  })
})

describe('toProduct', () => {
  it('retire les e-mails des avis et garde le reste du produit', () => {
    const product = toProduct({ id: 1, title: 'Mascara', reviews: responses } as ProductResponse)

    expect(product).toMatchObject({ id: 1, title: 'Mascara' })
    expect(product.reviews).toHaveLength(responses.length)
    expect(product.reviews[0]!.reviewerName).toBe(responses[0]!.reviewerName)
    expect(JSON.stringify(product)).not.toContain('@')
    expect(JSON.stringify(product)).not.toContain('reviewerEmail')
  })

  it('accepte un produit sans avis', () => {
    expect(toProduct({ id: 1 } as ProductResponse).reviews).toEqual([])
  })
})

describe('computeAverageRating', () => {
  it('calcule la moyenne des notes', () => {
    expect(computeAverageRating([review(5), review(4), review(4)])).toBeCloseTo(4.333, 3)
  })

  it('renvoie null sans avis', () => {
    expect(computeAverageRating([])).toBeNull()
  })
})

describe('computeRatingDistribution', () => {
  it('compte les avis de chaque note', () => {
    const distribution = computeRatingDistribution(withCounts(1, 0, 0, 1, 2))

    expect(distribution[5]).toEqual({ count: 2, percent: 50 })
    expect(distribution[4]).toEqual({ count: 1, percent: 25 })
    expect(distribution[3]).toEqual({ count: 0, percent: 0 })
    expect(distribution[1]).toEqual({ count: 1, percent: 25 })
  })

  it('donne le point manquant à la meilleure note quand les restes sont égaux', () => {
    // Trois tiers : 33,33 % chacun.
    expect(percents(withCounts(0, 0, 1, 1, 1))).toEqual([34, 33, 33, 0, 0])
  })

  it('donne le point manquant au plus fort reste', () => {
    // 1/7 = 14,29 %, 2/7 = 28,57 %, 4/7 = 57,14 % : le reste le plus fort est celui de 2/7.
    expect(percents(withCounts(1, 2, 0, 0, 4))).toEqual([57, 0, 0, 29, 14])
  })

  it('totalise toujours 100 %', () => {
    for (let a = 0; a <= 7; a++) {
      for (let b = 0; b <= 7; b++) {
        for (let c = 1; c <= 7; c++) {
          expect(sum(percents(withCounts(a, b, c, 1, 3)))).toBe(100)
        }
      }
    }
    expect(sum(percents(responses))).toBe(100)
  })

  it('renvoie 0 % partout sans avis', () => {
    expect(percents([])).toEqual([0, 0, 0, 0, 0])
  })

  it('ignore une note hors de 1 à 5', () => {
    expect(percents([review(0), review(6), review(4.5), review(5)])).toEqual([100, 0, 0, 0, 0])
  })
})

describe('sortReviews', () => {
  const old3 = review(3, '2023-05-01T00:00:00.000Z', 'old3')
  const new3 = review(3, '2025-05-01T00:00:00.000Z', 'new3')
  const mid5 = review(5, '2024-05-01T00:00:00.000Z', 'mid5')
  const mid1 = review(1, '2024-06-01T00:00:00.000Z', 'mid1')
  const reviews = [old3, mid5, new3, mid1]

  it.each<[ReviewSort, string[]]>([
    ['date_desc', ['new3', 'mid1', 'mid5', 'old3']],
    ['date_asc', ['old3', 'mid5', 'mid1', 'new3']],
    // À note égale (new3 et old3), le plus récent passe en premier dans les deux sens.
    ['note_desc', ['mid5', 'new3', 'old3', 'mid1']],
    ['note_asc', ['mid1', 'new3', 'old3', 'mid5']],
  ])('trie selon %s', (sort, expected) => {
    expect(sortReviews(reviews, sort).map(({ reviewerName }) => reviewerName)).toEqual(expected)
  })

  it('ne modifie pas le tableau d’origine', () => {
    const copy = [...reviews]
    sortReviews(reviews, 'note_desc')
    expect(reviews).toEqual(copy)
  })

  it('accepte une liste vide', () => {
    expect(sortReviews([], 'date_desc')).toEqual([])
  })
})

describe('filterReviews', () => {
  const reviews = withCounts(1, 1, 1, 2, 3)

  it('garde une seule note', () => {
    expect(filterReviews(reviews, [5])).toHaveLength(3)
  })

  it('garde plusieurs notes', () => {
    expect(filterReviews(reviews, [4, 5]).map(({ rating }) => rating)).toEqual([4, 4, 5, 5, 5])
  })

  it('ne filtre rien avec une liste de notes vide', () => {
    expect(filterReviews(reviews, [])).toEqual(reviews)
  })

  it('renvoie une liste vide quand aucune note ne correspond', () => {
    expect(filterReviews([review(5)], [1])).toEqual([])
  })
})
