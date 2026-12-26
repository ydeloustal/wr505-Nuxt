const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
})

const wholeCurrencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

/** Formate un montant en euros ; les montants entiers sont affichés sans décimales. */
export const formatPrice = (amount: number): string =>
  Number.isInteger(amount) ? wholeCurrencyFormatter.format(amount) : currencyFormatter.format(amount)

const ratingFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/** Formate une note sur 5 avec une décimale et une virgule : « 2,6 sur 5 », partout dans le site. */
export const formatRating = (rating: number): string => `${ratingFormatter.format(rating)} sur 5`

// Fuseau fixe : sans lui, le serveur (UTC) et le navigateur pourraient afficher deux jours différents.
const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })

/** Formate une date ISO en français : « 12 mars 2025 ». */
export const formatDate = (isoDate: string): string => dateFormatter.format(new Date(isoDate))

/** Arrondit un pourcentage de remise pour le badge « −X % ». */
export const formatDiscount = (percentage: number): string => `−${Math.round(percentage)} %`
