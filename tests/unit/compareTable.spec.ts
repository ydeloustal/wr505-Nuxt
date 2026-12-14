import { describe, expect, it } from 'vitest'
import type { CompareProduct } from '../../types/dummyjson'
import { buildCompareRows, filterCompareRows, findBestIndexes } from '../../utils/compareTable'

const product = (overrides: Partial<CompareProduct> = {}): CompareProduct => ({
  id: 1,
  title: 'Produit',
  price: 10,
  discountPercentage: 0,
  rating: 4,
  stock: 10,
  category: 'beauty',
  brand: 'Essence',
  thumbnail: '',
  availabilityStatus: 'In Stock',
  warrantyInformation: '1 year warranty',
  shippingInformation: 'Ships in 2 days',
  returnPolicy: '30 days return policy',
  ...overrides,
})

const row = (rows: ReturnType<typeof buildCompareRows>, key: string) => rows.find(candidate => candidate.key === key)!

describe('findBestIndexes', () => {
  it('trouve la valeur la plus basse avec la règle « min »', () => {
    expect(findBestIndexes([30, 10, 20], 'min')).toEqual([1])
  })

  it('trouve la valeur la plus haute avec la règle « max »', () => {
    expect(findBestIndexes([3.5, 4.8, 4.1], 'max')).toEqual([1])
  })

  it('renvoie tous les ex æquo', () => {
    expect(findBestIndexes([10, 5, 5], 'min')).toEqual([1, 2])
  })

  it('ne désigne aucun gagnant quand toutes les valeurs sont égales', () => {
    expect(findBestIndexes([7, 7, 7], 'max')).toEqual([])
  })

  it('ne désigne aucun gagnant avec moins de deux valeurs comparables', () => {
    expect(findBestIndexes([], 'min')).toEqual([])
    expect(findBestIndexes([12], 'min')).toEqual([])
    expect(findBestIndexes([12, null, undefined, Number.NaN], 'min')).toEqual([])
  })

  it('ignore les valeurs absentes en gardant les indices d’origine', () => {
    expect(findBestIndexes([null, 8, Number.POSITIVE_INFINITY, 3], 'max')).toEqual([1])
  })

  it('accepte zéro comme valeur valide (rupture de stock)', () => {
    expect(findBestIndexes([0, 4], 'min')).toEqual([0])
  })
})

describe('buildCompareRows', () => {
  const products = [
    product({ id: 1, price: 49.99, rating: 4.5, stock: 3, discountPercentage: 12.4 }),
    product({ id: 2, price: 9.99, rating: 3.1, stock: 0, brand: undefined }),
    product({ id: 3, price: 19, rating: 4.5, stock: 40 }),
  ]
  const rows = buildCompareRows(products)

  it('crée une ligne par caractéristique et une cellule par produit', () => {
    expect(rows.map(candidate => candidate.label)).toEqual([
      'Prix', 'Remise', 'Note', 'Stock', 'Catégorie', 'Marque', 'Disponibilité', 'Livraison', 'Garantie', 'Retour',
    ])
    expect(rows.every(candidate => candidate.cells.length === 3)).toBe(true)
  })

  it('marque le prix le plus bas avec le libellé « Meilleur prix »', () => {
    const price = row(rows, 'price')
    expect(price.bestLabel).toBe('Meilleur prix')
    expect(price.cells.map(cell => cell.best)).toEqual([false, true, false])
    expect(price.cells[1]!.text).toMatch(/^9,99\s€$/)
  })

  it('marque toutes les notes les plus hautes ex æquo', () => {
    const rating = row(rows, 'rating')
    expect(rating.bestLabel).toBe('Meilleure note')
    expect(rating.cells.map(cell => cell.best)).toEqual([true, false, true])
    expect(rating.cells[0]!.text).toBe('4,5 / 5')
  })

  it('marque le stock le plus élevé et affiche la rupture en texte', () => {
    const stock = row(rows, 'stock')
    expect(stock.bestLabel).toBe('Stock le plus élevé')
    expect(stock.cells.map(cell => cell.best)).toEqual([false, false, true])
    expect(stock.cells[1]!.text).toBe('Rupture de stock')
    expect(stock.cells[2]!.text).toBe('40 en stock')
  })

  it('ne désigne pas de meilleure valeur sur les lignes descriptives', () => {
    expect(row(rows, 'discount').bestLabel).toBeUndefined()
    expect(row(rows, 'discount').cells.map(cell => cell.text)).toEqual(['−12 %', 'Aucune', 'Aucune'])
    expect(row(rows, 'category').cells.some(cell => cell.best)).toBe(false)
  })

  it('remplace une information absente par un tiret', () => {
    expect(row(rows, 'brand').cells[1]!.text).toBe('—')
    const empty = buildCompareRows([product({ availabilityStatus: '', shippingInformation: '', warrantyInformation: '', returnPolicy: '' })])
    expect(['availability', 'shipping', 'warranty', 'returns'].map(key => row(empty, key).cells[0]!.text)).toEqual(['—', '—', '—', '—'])
  })

  it('indique si une ligne diffère d’un produit à l’autre', () => {
    expect(row(rows, 'price').differs).toBe(true)
    expect(row(rows, 'category').differs).toBe(false)
  })

  it('renvoie des lignes sans cellule pour une liste vide', () => {
    expect(buildCompareRows([]).every(candidate => candidate.cells.length === 0 && !candidate.differs)).toBe(true)
  })
})

describe('filterCompareRows', () => {
  const rows = buildCompareRows([product({ id: 1, price: 10 }), product({ id: 2, price: 20 })])

  it('garde toutes les lignes quand l’option est désactivée', () => {
    expect(filterCompareRows(rows, false)).toHaveLength(rows.length)
  })

  it('ne garde que les lignes qui diffèrent quand l’option est activée', () => {
    expect(filterCompareRows(rows, true).map(candidate => candidate.key)).toEqual(['price'])
  })

  it('ne modifie pas le tableau reçu', () => {
    const copy = filterCompareRows(rows, false)
    expect(copy).not.toBe(rows)
  })
})
