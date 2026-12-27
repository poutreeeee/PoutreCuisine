import { AISLES, MAX_PRICE_CENTS, storeName } from '../data/options.js'
import { formatEuros, plural } from './format.js'

/** Lignes de la liste : ingrédients des repas et articles ajoutés à la main, au même format. */
export const toLines = (items, extras) => [
  ...items.map(({ ingredient, qty, packs, cost }) => ({
    id: ingredient.id,
    name: ingredient.name,
    aisle: ingredient.aisle,
    packs,
    cost,
    qty,
    ingredient,
  })),
  // `cost` vaut null quand aucun prix n'a été saisi.
  ...extras.map(({ id, name, aisle, cents }) => ({ id, name, aisle, packs: 1, cost: cents, isExtra: true })),
]

export function groupByAisle(lines) {
  return AISLES.map((aisle) => ({
    aisle,
    lines: lines.filter((l) => l.aisle === aisle).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  })).filter((group) => group.lines.length > 0)
}

export const totalCost = (lines) => lines.reduce((sum, l) => sum + (l.cost ?? 0), 0)

/** « 14 repas sur 7 jours pour 2 personnes » */
export const describePlan = ({ meals, days, people }) =>
  `${meals.length} repas sur ${plural(days, 'jour')} pour ${plural(people, 'personne')}`

export function shoppingListText(lines, plan) {
  const sections = groupByAisle(lines).map((group) =>
    [
      group.aisle.toUpperCase(),
      ...group.lines.map(({ name, packs, cost, ingredient }) => {
        const pack = ingredient ? ` : ${packs} × ${ingredient.pack.label}` : ''
        return `- ${name}${pack}${cost === null ? '' : `, ${formatEuros(cost)}`}`
      }),
    ].join('\n'),
  )
  return [
    `Liste de courses ${storeName(plan.storeId)} (${describePlan(plan)})`,
    ...sections,
    `Total estimé : ${formatEuros(totalCost(lines))}`,
  ].join('\n\n')
}

/** « 1,29 », « 1.29 € » ou « 2 » en centimes ; null si ce n'est pas un prix. */
export function parsePrice(text) {
  const match = text.replace(/[\s€]/g, '').match(/^(\d+)(?:[.,](\d{1,2}))?$/)
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents <= MAX_PRICE_CENTS ? cents : null
}
