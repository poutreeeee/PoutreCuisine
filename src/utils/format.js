import { storeName } from '../data/options.js'
import { groupByAisle } from './planner.js'

const euroFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })

export const formatEuros = (cents) => euroFormat.format(cents / 100)

/** « 1 repas », « 3 recettes » : `repas` est déjà invariable. */
export const plural = (n, word) => `${n} ${n > 1 && !/[sx]$/.test(word) ? `${word}s` : word}`

// Espace insécable : la quantité et son unité restent sur la même ligne.
const NBSP = '\u00a0'

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' }

function formatCount(qty) {
  const whole = Math.floor(qty)
  const fraction = FRACTIONS[qty - whole]
  if (!fraction) return numberFormat.format(qty)
  return whole > 0 ? `${whole}${NBSP}${fraction}` : fraction
}

export function formatQty(qty, unit) {
  if (unit === 'g') return qty >= 1000 ? `${numberFormat.format(qty / 1000)}${NBSP}kg` : `${numberFormat.format(qty)}${NBSP}g`
  if (unit === 'ml') {
    if (qty >= 1000) return `${numberFormat.format(qty / 1000)}${NBSP}L`
    return qty >= 100 ? `${numberFormat.format(qty / 10)}${NBSP}cl` : `${numberFormat.format(qty)}${NBSP}ml`
  }
  if (unit === 'pièce') return formatCount(qty)
  return `${formatCount(qty)}${NBSP}${unit}${qty >= 2 ? 's' : ''}`
}

export function shoppingListText({ items, total, storeId, meals, people }) {
  const sections = groupByAisle(items).map(({ aisle, items: aisleItems }) => {
    const lines = aisleItems.map(
      ({ ingredient, packs, cost }) => `- ${ingredient.name} : ${packs} × ${ingredient.pack.label}, ${formatEuros(cost)}`,
    )
    return [aisle.toUpperCase(), ...lines].join('\n')
  })
  return [
    `Liste de courses ${storeName(storeId)} (${meals} repas pour ${plural(people, 'personne')})`,
    ...sections,
    `Total estimé : ${formatEuros(total)}`,
  ].join('\n\n')
}
