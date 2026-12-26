import { describe, expect, it } from 'vitest'
import { parseReviewQuery, toggleRating, toReviewQuery } from '../../utils/reviewQuery'

describe('parseReviewQuery', () => {
  it('lit le tri et plusieurs notes', () => {
    expect(parseReviewQuery({ avis_tri: 'note_desc', avis_notes: '4,5' })).toEqual({ sort: 'note_desc', ratings: [4, 5] })
  })

  it('affiche tous les avis, du plus récent au plus ancien, par défaut', () => {
    expect(parseReviewQuery({})).toEqual({ sort: 'date_desc', ratings: [] })
  })

  it('ignore les valeurs inconnues, les doublons et les espaces', () => {
    expect(parseReviewQuery({ avis_tri: 'abc', avis_notes: '5, 4,5,9,x,,4.5' })).toEqual({ sort: 'date_desc', ratings: [4, 5] })
  })

  it('accepte un paramètre répété', () => {
    expect(parseReviewQuery({ avis_notes: ['1', '3'] }).ratings).toEqual([1, 3])
  })
})

describe('toReviewQuery', () => {
  it('écrit le tri et les notes', () => {
    expect(toReviewQuery({ sort: 'note_desc', ratings: [5, 4] })).toEqual({ avis_tri: 'note_desc', avis_notes: '4,5' })
  })

  it('n’écrit rien pour l’affichage par défaut', () => {
    expect(toReviewQuery({ sort: 'date_desc', ratings: [] })).toEqual({})
  })
})

describe('toggleRating', () => {
  it('ajoute une note, dans l’ordre', () => {
    expect(toggleRating([5], 4)).toEqual([4, 5])
  })

  it('retire une note déjà choisie', () => {
    expect(toggleRating([4, 5], 5)).toEqual([4])
  })
})
