import type { CompareProduct } from '~~/types/dummyjson'
import { formatDiscount, formatPrice } from './format'

/** Sens de la meilleure valeur : la plus basse (prix) ou la plus haute (note, stock). */
export type BestRule = 'min' | 'max'

export interface CompareCell {
  text: string
  best: boolean
}

export interface CompareRow {
  key: string
  label: string
  /** Libellé affiché à côté de la meilleure valeur : la couleur ne doit pas être le seul indice. */
  bestLabel?: string
  cells: CompareCell[]
  /** Faux quand tous les produits ont la même valeur (masqué par « Afficher uniquement les différences »). */
  differs: boolean
}

interface RowDefinition {
  key: string
  label: string
  text: (product: CompareProduct) => string
  best?: { rule: BestRule, label: string, score: (product: CompareProduct) => number }
}

const MISSING = '—'

const formatNumber = (value: number): string => String(Math.round(value * 100) / 100).replace('.', ',')

/** « 15,14 × 13,08 × 22,99 cm », ou un tiret si l'API ne fournit pas de dimensions exploitables. */
export const formatDimensions = (dimensions: CompareProduct['dimensions'] | undefined): string => {
  if (!dimensions) return MISSING
  const { width, height, depth } = dimensions
  if (![width, height, depth].every(value => typeof value === 'number' && Number.isFinite(value))) return MISSING
  return `${formatNumber(width)} × ${formatNumber(height)} × ${formatNumber(depth)} cm`
}

const ROWS: RowDefinition[] = [
  {
    key: 'price',
    label: 'Prix',
    text: product => formatPrice(product.price),
    best: { rule: 'min', label: 'Meilleur prix', score: product => product.price },
  },
  {
    key: 'discount',
    label: 'Remise',
    text: product => (product.discountPercentage > 0 ? formatDiscount(product.discountPercentage) : 'Aucune'),
  },
  {
    key: 'rating',
    label: 'Note',
    text: product => `${product.rating.toFixed(1).replace('.', ',')} / 5`,
    best: { rule: 'max', label: 'Meilleure note', score: product => product.rating },
  },
  { key: 'availability', label: 'Disponibilité', text: product => product.availabilityStatus || MISSING },
  {
    key: 'stock',
    label: 'Stock',
    text: product => (product.stock > 0 ? `${product.stock} en stock` : 'Rupture de stock'),
    best: { rule: 'max', label: 'Stock le plus élevé', score: product => product.stock },
  },
  { key: 'brand', label: 'Marque', text: product => product.brand || MISSING },
  { key: 'category', label: 'Catégorie', text: product => product.category },
  { key: 'weight', label: 'Poids', text: product => (product.weight ? `${formatNumber(product.weight)} kg` : MISSING) },
  { key: 'dimensions', label: 'Dimensions (l × h × p)', text: product => formatDimensions(product.dimensions) },
  { key: 'warranty', label: 'Garantie', text: product => product.warrantyInformation || MISSING },
  { key: 'shipping', label: 'Livraison', text: product => product.shippingInformation || MISSING },
  { key: 'returns', label: 'Retour', text: product => product.returnPolicy || MISSING },
]

/**
 * Indices des meilleures valeurs d'une ligne, ex æquo compris. Les valeurs absentes ou non finies
 * sont ignorées. Aucune meilleure valeur quand moins de deux valeurs sont comparables ou quand
 * elles sont toutes égales : rien ne départage les produits.
 */
export const findBestIndexes = (values: ReadonlyArray<number | null | undefined>, rule: BestRule): number[] => {
  const comparable = values
    .map((value, index) => ({ value, index }))
    .filter((entry): entry is { value: number, index: number } => typeof entry.value === 'number' && Number.isFinite(entry.value))

  if (comparable.length < 2) return []

  const scores = comparable.map(entry => entry.value)
  const best = rule === 'min' ? Math.min(...scores) : Math.max(...scores)
  if (scores.every(score => score === best)) return []

  return comparable.filter(entry => entry.value === best).map(entry => entry.index)
}

/** Lignes du tableau comparatif : une par caractéristique, une cellule par produit, dans l'ordre reçu. */
export const buildCompareRows = (products: readonly CompareProduct[]): CompareRow[] =>
  ROWS.map((row) => {
    const texts = products.map(row.text)
    const bestIndexes = row.best ? findBestIndexes(products.map(row.best.score), row.best.rule) : []

    return {
      key: row.key,
      label: row.label,
      bestLabel: row.best?.label,
      cells: texts.map((text, index) => ({ text, best: bestIndexes.includes(index) })),
      differs: new Set(texts).size > 1,
    }
  })

/** Option « Afficher uniquement les différences » : retire les lignes identiques pour tous les produits. */
export const filterCompareRows = (rows: readonly CompareRow[], onlyDifferences: boolean): CompareRow[] =>
  onlyDifferences ? rows.filter(row => row.differs) : [...rows]
