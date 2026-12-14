import { describe, expect, it } from 'vitest'
import { parseRecentlyViewedCookie, pushRecentlyViewed, RECENTLY_VIEWED_MAX } from '../../utils/recentlyViewed'

describe('parseRecentlyViewedCookie', () => {
  it('lit une liste séparée par des virgules, du plus récent au plus ancien', () => {
    expect(parseRecentlyViewedCookie('9,4,7')).toEqual([9, 4, 7])
  })

  it('accepte un nombre seul ou un tableau (décodage JSON de useCookie)', () => {
    expect(parseRecentlyViewedCookie(12)).toEqual([12])
    expect(parseRecentlyViewedCookie([3, '5'])).toEqual([3, 5])
  })

  it('renvoie une liste vide pour un cookie absent, vide ou corrompu', () => {
    expect(parseRecentlyViewedCookie(undefined)).toEqual([])
    expect(parseRecentlyViewedCookie(null)).toEqual([])
    expect(parseRecentlyViewedCookie([])).toEqual([])
    expect(parseRecentlyViewedCookie('abc')).toEqual([])
    expect(parseRecentlyViewedCookie('abc,-1,0')).toEqual([])
    expect(parseRecentlyViewedCookie('{"ids":[1,')).toEqual([])
    expect(parseRecentlyViewedCookie({ ids: [1] })).toEqual([])
  })

  it('ignore les éléments vides et supprime les doublons', () => {
    expect(parseRecentlyViewedCookie('1,,2')).toEqual([1, 2])
    expect(parseRecentlyViewedCookie('5,5,5')).toEqual([5])
  })

  it('limite la liste à 10 produits', () => {
    expect(RECENTLY_VIEWED_MAX).toBe(10)
    expect(parseRecentlyViewedCookie('1,2,3,4,5,6,7,8,9,10,11,12')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
})

describe('pushRecentlyViewed', () => {
  it('place un nouveau produit en tête', () => {
    expect(pushRecentlyViewed([2, 3], 1)).toEqual([1, 2, 3])
    expect(pushRecentlyViewed([], 5)).toEqual([5])
  })

  it('remonte en tête un produit déjà vu, sans le dupliquer', () => {
    expect(pushRecentlyViewed([1, 2, 3], 3)).toEqual([3, 1, 2])
    expect(pushRecentlyViewed([1, 2, 3], 1)).toEqual([1, 2, 3])
  })

  it('fait sortir le plus ancien au-delà de 10 produits', () => {
    const full = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    expect(pushRecentlyViewed(full, 11)).toEqual([11, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(pushRecentlyViewed([1, 2, 3], 4, 3)).toEqual([4, 1, 2])
  })

  it('ne modifie pas le tableau reçu', () => {
    const ids = [1, 2, 3]
    pushRecentlyViewed(ids, 2)
    expect(ids).toEqual([1, 2, 3])
  })
})
