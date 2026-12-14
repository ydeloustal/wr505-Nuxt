import { parseCompareIds } from './compare'

export const RECENTLY_VIEWED_MAX = 10

/**
 * Lit la valeur brute du cookie `recently_viewed` (« 4,8,15 », tableau ou nombre seul que
 * `useCookie` a pu décoder en JSON) : entiers positifs, sans doublon, du plus récent au plus ancien,
 * limités à 10. Un cookie corrompu (JSON invalide, valeurs non numériques) donne une liste vide.
 */
export function parseRecentlyViewedCookie(raw: unknown): number[] {
  return parseCompareIds(raw, RECENTLY_VIEWED_MAX)
}

/**
 * Place `id` en tête de l'historique (un produit déjà vu remonte au lieu d'être dupliqué) et
 * oublie les plus anciens au-delà de `max`. Ne modifie pas le tableau reçu.
 */
export function pushRecentlyViewed(ids: number[], id: number, max = RECENTLY_VIEWED_MAX): number[] {
  return [id, ...ids.filter(current => current !== id)].slice(0, max)
}
