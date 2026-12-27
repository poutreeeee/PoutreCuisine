// Ce qui reste d'une semaine à l'autre. Tout est estimé : c'est l'utilisateur qui coche ce qu'il a vraiment.

// Hors de ces rayons, un paquet entamé ne se garde pas jusqu'à la semaine suivante…
const KEEPING_AISLES = new Set(['Épicerie', 'Surgelés'])
// … sauf ceux-ci.
const KEEPING = new Set([
  'oignon', 'ail', 'carotte', 'pomme_de_terre', 'patate_douce', 'citron', 'chou', 'potiron', 'pomme',
  'oeuf', 'beurre', 'emmental', 'parmesan', 'olives', 'concentre_tomate',
])
// Moins d'un quart de paquet ne suffit pas pour une recette de plus.
const ENOUGH = 0.25

/**
 * Restes probables d'un menu : [{ ingredient, left, likely }]. `items` et `stock` viennent de summarize.
 * `left` : quantité qui devrait rester, null pour ce que l'on avait déjà ; `likely` : à cocher d'avance.
 */
export function leftoversOf(items, stock) {
  return [
    ...items.map(({ ingredient, qty, packs }) => {
      const left = Math.max(0, packs * ingredient.pack.size - qty)
      const keeps = KEEPING_AISLES.has(ingredient.aisle) || KEEPING.has(ingredient.id)
      return { ingredient, left, likely: keeps && left >= ingredient.pack.size * ENOUGH }
    }),
    ...stock.map(({ ingredient }) => ({ ingredient, left: null, likely: true })),
  ].toSorted((a, b) => b.likely - a.likely || a.ingredient.name.localeCompare(b.ingredient.name, 'fr'))
}
