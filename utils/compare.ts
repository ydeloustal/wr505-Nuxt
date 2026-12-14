export const COMPARE_MAX = 3

export interface CompareToggleResult {
  ids: number[]
  /** `true` quand la sélection est pleine : le produit n'a pas été ajouté. */
  rejected: boolean
}

/**
 * Lit la valeur brute du cookie `compare` (« 1,2,3 », tableau, nombre seul que `useCookie` a pu
 * décoder en JSON, ou valeur absente) et renvoie une liste d'identifiants sûre : entiers positifs,
 * sans doublon, limitée à `max` éléments. Toute entrée illisible donne une liste vide.
 */
export function parseCompareIds(raw: unknown, max = COMPARE_MAX): number[] {
  let parts: unknown[]

  if (Array.isArray(raw)) parts = raw
  else if (typeof raw === 'string') parts = raw.split(',')
  else if (typeof raw === 'number') parts = [raw]
  else return []

  const ids: number[] = []

  for (const part of parts) {
    const id = typeof part === 'string' ? Number(part.trim() || Number.NaN) : part
    if (typeof id === 'number' && Number.isInteger(id) && id > 0 && !ids.includes(id)) ids.push(id)
  }

  return ids.slice(0, max)
}

/** Valeur canonique du paramètre d'URL `ids` : identifiants séparés par des virgules. */
export const toCompareParam = (ids: number[]): string => ids.join(',')

/** Deux sélections contiennent-elles les mêmes produits ? L'ordre n'est pas pris en compte. */
export const isSameSelection = (a: number[], b: number[]): boolean =>
  a.length === b.length && a.every(id => b.includes(id))

/**
 * Ajoute `id` à la sélection s'il n'y est pas, le retire s'il y est déjà. Quand la sélection est
 * pleine, elle est renvoyée telle quelle avec `rejected: true` pour que l'interface puisse annoncer
 * le refus. Ne modifie pas le tableau reçu.
 */
export function toggleCompare(ids: number[], id: number, max = COMPARE_MAX): CompareToggleResult {
  if (ids.includes(id)) return { ids: ids.filter(current => current !== id), rejected: false }
  if (ids.length >= max) return { ids: [...ids], rejected: true }
  return { ids: [...ids, id], rejected: false }
}
