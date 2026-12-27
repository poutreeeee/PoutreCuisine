import ingredients from '../data/ingredients.json'
import recipes from '../data/recipes.json'
import { AISLES } from '../data/options.js'

// Tous les montants sont manipulés en centimes (entiers) pour comparer
// le panier au budget sans erreur d'arrondi.
// Les recettes sont écrites pour une portion : `people` multiplie les quantités.

export const ingredientById = new Map(ingredients.map((i) => [i.id, i]))
export const recipeById = new Map(recipes.map((r) => [r.id, r]))

const SEARCH_TRIES = 40
const PLANS_COMPARED = 6
// Garde-fou si la base de recettes grandit beaucoup : la recherche exacte
// s'arrête là et on garde le meilleur panier trouvé.
const MAX_STEPS = 200_000

const toCents = (euros) => Math.round(euros * 100)

// La marge absorbe les erreurs de virgule flottante (0,1 + 0,2 > 0,3).
const packsNeeded = (qty, size) => Math.ceil(qty / size - 1e-9)

export function filterRecipes(filters = []) {
  return recipes.filter((r) => filters.every((f) => r.tags.includes(f)))
}

/** Une recette ne revient plusieurs fois que si le filtre laisse trop peu de choix. */
const maxRepeats = (poolSize, meals) => Math.ceil(meals / poolSize)

/** Panier réel : quantités cumulées entre recettes, puis arrondies au conditionnement. */
export function buildCart(recipeIds, storeId, people = 1) {
  const needs = new Map()
  for (const id of recipeIds) {
    for (const { id: ingredientId, qty } of recipeById.get(id).ingredients) {
      needs.set(ingredientId, (needs.get(ingredientId) ?? 0) + qty * people)
    }
  }
  const items = [...needs].map(([id, qty]) => {
    const ingredient = ingredientById.get(id)
    const packs = packsNeeded(qty, ingredient.pack.size)
    return { ingredient, qty, packs, cost: packs * toCents(ingredient.prices[storeId]) }
  })
  return { items, total: items.reduce((sum, i) => sum + i.cost, 0) }
}

export const cartCost = (recipeIds, storeId, people = 1) => buildCart(recipeIds, storeId, people).total

/** Prix de la quantité réellement consommée dans une portion. */
export function portionCost(recipe, storeId) {
  const cents = recipe.ingredients.reduce((sum, { id, qty }) => {
    const { pack, prices } = ingredientById.get(id)
    return sum + (qty / pack.size) * prices[storeId] * 100
  }, 0)
  return Math.round(cents)
}

export function groupByAisle(items) {
  return AISLES.map((aisle) => ({
    aisle,
    items: items
      .filter((i) => i.ingredient.aisle === aisle)
      .sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'fr')),
  })).filter((group) => group.items.length > 0)
}

export function summarize(recipeIds, storeId, people = 1) {
  const { items, total } = buildCart(recipeIds, storeId, people)
  const separate = recipeIds.reduce((sum, id) => sum + cartCost([id], storeId, people), 0)
  return {
    items,
    total,
    perMeal: Math.round(total / recipeIds.length),
    perPortion: Math.round(total / recipeIds.length / people),
    // Ce que coûteraient les mêmes repas si on faisait les courses recette par recette.
    savings: separate - total,
  }
}

function shuffle(list, random) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const pick = (list, random) => list[Math.floor(random() * list.length)]

const ingredientIndex = new Map(ingredients.map((ingredient, i) => [ingredient.id, i]))
const packSizes = ingredients.map((i) => i.pack.size)
const recipeLines = new Map(
  recipes.map((r) => [r.id, r.ingredients.map(({ id, qty }) => ({ i: ingredientIndex.get(id), qty }))]),
)

/** Panier modifiable recette par recette, pour tester des milliers d'échanges rapidement. */
function createBasket(storeId, people) {
  const prices = ingredients.map((i) => toCents(i.prices[storeId]))
  const needs = new Float64Array(ingredients.length)
  const lineCost = (i, qty) => packsNeeded(qty, packSizes[i]) * prices[i]
  const change = (recipeId, sign) => {
    for (const { i, qty } of recipeLines.get(recipeId)) {
      const before = needs[i]
      needs[i] = before + sign * qty * people
      basket.total += lineCost(i, needs[i]) - lineCost(i, before)
    }
  }
  const basket = {
    total: 0,
    needs,
    prices,
    add: (recipeId) => change(recipeId, 1),
    remove: (recipeId) => change(recipeId, -1),
    /** Total si on ajoutait cette recette, sans l'ajouter. */
    totalWith: (recipeId) =>
      recipeLines
        .get(recipeId)
        .reduce((sum, { i, qty }) => sum + lineCost(i, needs[i] + qty * people) - lineCost(i, needs[i]), basket.total),
  }
  return basket
}

const countOf = (ids, id) => ids.filter((x) => x === id).length

/** Tous les échanges « une recette contre une autre » qui font baisser le total. */
function cheaperSwaps(ids, basket, poolIds, repeats) {
  const start = basket.total
  const swaps = []
  ids.forEach((current, index) => {
    basket.remove(current)
    for (const candidate of poolIds) {
      if (candidate === current || countOf(ids, candidate) >= repeats) continue
      const total = basket.totalWith(candidate)
      if (total < start) swaps.push({ index, candidate, total })
    }
    basket.add(current)
  })
  return swaps.sort((a, b) => a.total - b.total)
}

function applySwap(ids, basket, { index, candidate }) {
  basket.remove(ids[index])
  basket.add(candidate)
  ids[index] = candidate
}

/**
 * Bon panier de départ : on part de chaque recette possible, on complète avec
 * la moins coûteuse à ajouter, puis on échange tant que le total baisse.
 */
function findCheap(poolIds, meals, storeId, people, repeats) {
  let best = null
  for (const seed of poolIds) {
    const basket = createBasket(storeId, people)
    const ids = [seed]
    basket.add(seed)
    while (ids.length < meals) {
      let next = null
      for (const candidate of poolIds) {
        if (countOf(ids, candidate) >= repeats) continue
        const total = basket.totalWith(candidate)
        if (!next || total < next.total) next = { candidate, total }
      }
      basket.add(next.candidate)
      ids.push(next.candidate)
    }
    for (;;) {
      const [swap] = cheaperSwaps(ids, basket, poolIds, repeats)
      if (!swap) break
      applySwap(ids, basket, swap)
    }
    if (!best || basket.total < best.total) best = { recipeIds: ids, total: basket.total }
  }
  return best
}

/**
 * Surcoût minimal d'une recette ajoutée au panier, quelles que soient les
 * recettes ajoutées en même temps :
 * - ingrédient déjà au panier : seulement ce qui dépasse le reste du paquet entamé ;
 * - nouvel ingrédient : le prix de la quantité utilisée ou, si toutes les recettes
 *   réunies ne finissent pas un paquet, sa part du prix de ce paquet.
 */
function createMinExtra(basket, poolIds, repeats, people) {
  const poolQty = new Float64Array(ingredients.length)
  for (const id of poolIds) {
    for (const { i, qty } of recipeLines.get(id)) poolQty[i] += qty * people * repeats
  }
  const spread = packSizes.map((size, i) => (poolQty[i] > 0 ? Math.max(1, size / poolQty[i]) : 1))
  return (recipeId) => {
    let extra = 0
    for (const { i, qty } of recipeLines.get(recipeId)) {
      const unitPrice = basket.prices[i] / packSizes[i]
      const need = basket.needs[i]
      if (need > 1e-9) {
        const paid = packsNeeded(need, packSizes[i]) * basket.prices[i]
        extra += Math.max(0, (need + qty * people) * unitPrice - paid)
      } else {
        extra += qty * people * unitPrice * spread[i]
      }
    }
    return extra
  }
}

/**
 * Panier le moins cher possible : on explore toutes les combinaisons en
 * abandonnant une piste dès que son total, plus le surcoût minimal des repas
 * restants, ne peut plus battre le meilleur prix connu. C'est la partie lente :
 * si un panier à `enough` centimes ou moins suffit, on rend le premier trouvé.
 */
export function findCheapest(poolIds, meals, storeId, people = 1, enough = 0) {
  const repeats = maxRepeats(poolIds.length, meals)
  let best = findCheap(poolIds, meals, storeId, people, repeats)
  if (best.total <= enough) return best

  const order = poolIds
    .map((id) => ({ id, cost: cartCost([id], storeId, people) }))
    .sort((a, b) => a.cost - b.cost)
    .map((r) => r.id)
  const basket = createBasket(storeId, people)
  const minExtra = createMinExtra(basket, poolIds, repeats, people)
  const ids = []
  let steps = 0

  const explore = (from, timesUsed) => {
    if (best.total <= enough || ++steps > MAX_STEPS) return
    const left = meals - ids.length
    if (left === 0) {
      if (basket.total < best.total) best = { recipeIds: [...ids], total: basket.total }
      return
    }
    const extras = []
    for (let r = from; r < order.length; r++) {
      const copies = r === from ? repeats - timesUsed : repeats
      const extra = minExtra(order[r])
      for (let c = 0; c < copies; c++) extras.push(extra)
    }
    if (extras.length < left) return
    extras.sort((a, b) => a - b)
    const bound = extras.slice(0, left).reduce((sum, extra) => sum + extra, basket.total)
    // Les totaux sont des centimes entiers : il faut gagner au moins 1 centime.
    if (bound > best.total - 1 + 1e-6) return

    for (let r = from; r < order.length; r++) {
      const used = r === from ? timesUsed : 0
      if (used >= repeats) continue
      ids.push(order[r])
      basket.add(order[r])
      explore(r, used + 1)
      basket.remove(order[r])
      ids.pop()
    }
  }
  explore(0, 0)
  return best
}

/** Tirage au hasard, ramené sous le budget par échanges successifs. Null si c'est un échec. */
function randomPlanWithin(budget, poolIds, meals, storeId, people, random) {
  const repeats = maxRepeats(poolIds.length, meals)
  const ids = []
  while (ids.length < meals) {
    ids.push(...shuffle(poolIds, random).slice(0, meals - ids.length))
  }
  const basket = createBasket(storeId, people)
  ids.forEach(basket.add)
  while (basket.total > budget) {
    const swaps = cheaperSwaps(ids, basket, poolIds, repeats)
    if (swaps.length === 0) return null
    // Choisir parmi les meilleurs échanges garde des menus variés d'un tirage à l'autre.
    applySwap(ids, basket, pick(swaps.slice(0, 5), random))
  }
  return { recipeIds: ids, total: basket.total }
}

/**
 * Génère un plan de repas.
 * status : 'ok' (budget respecté) | 'over' (impossible : panier le moins cher, minCost centimes)
 *          | 'empty' (aucune recette)
 */
export function generatePlan({ budget, storeId, meals, people = 1, filters = [], random = Math.random }) {
  const poolIds = filterRecipes(filters).map((r) => r.id)
  if (poolIds.length === 0) return { status: 'empty', recipeIds: [] }

  const budgetCents = toCents(budget)
  const cheapest = findCheapest(poolIds, meals, storeId, people, budgetCents)
  if (cheapest.total > budgetCents) {
    return { status: 'over', recipeIds: cheapest.recipeIds, minCost: cheapest.total }
  }

  // Parmi plusieurs menus qui tiennent dans le budget, garder celui qui
  // partage le mieux ses ingrédients (le moins de restes).
  let best = null
  let found = 0
  for (let i = 0; i < SEARCH_TRIES && found < PLANS_COMPARED; i++) {
    const plan = randomPlanWithin(budgetCents, poolIds, meals, storeId, people, random)
    if (!plan) continue
    found++
    const { savings, total } = summarize(plan.recipeIds, storeId, people)
    const sharing = savings / (savings + total)
    if (!best || sharing > best.sharing) best = { recipeIds: plan.recipeIds, sharing }
  }
  return { status: 'ok', recipeIds: best?.recipeIds ?? shuffle(cheapest.recipeIds, random) }
}

/**
 * Remplace une seule recette du plan.
 * status : 'ok' | 'over' (le plan dépassait déjà le budget : alternative la moins chère)
 *          | 'none' (rien ne tient dans le budget) | 'exhausted' (toutes les recettes du filtre servent déjà)
 */
export function replaceMeal({
  recipeIds,
  index,
  budget,
  storeId,
  people = 1,
  filters = [],
  rejected = [],
  random = Math.random,
}) {
  const budgetCents = toCents(budget)
  const others = recipeIds.filter((_, i) => i !== index)
  const poolIds = filterRecipes(filters).map((r) => r.id)
  const repeats = maxRepeats(poolIds.length, recipeIds.length)
  const candidates = poolIds.filter((id) => id !== recipeIds[index] && countOf(others, id) < repeats)
  if (candidates.length === 0) return { status: 'exhausted', recipeIds }

  const unused = candidates.filter((id) => !others.includes(id))
  const fresh = unused.filter((id) => !rejected.includes(id))
  // Recettes jamais écartées d'abord (au hasard), puis déjà écartées (la plus ancienne en premier).
  // Un doublon seulement s'il ne reste rien d'autre.
  const tiers = unused.length > 0 ? [fresh, unused] : [candidates]

  const withRecipe = (id) => recipeIds.map((current, i) => (i === index ? id : current))
  const costed = tiers.map((ids) => ids.map((id) => ({ id, total: cartCost(withRecipe(id), storeId, people) })))

  const oldestRejection = (list) =>
    list.reduce((a, b) => (rejected.lastIndexOf(b.id) < rejected.lastIndexOf(a.id) ? b : a))
  for (const tier of costed) {
    const affordable = tier.filter((c) => c.total <= budgetCents)
    if (affordable.length === 0) continue
    const never = affordable.filter((c) => !rejected.includes(c.id))
    const choice = never.length > 0 ? pick(never, random) : oldestRejection(affordable)
    return { status: 'ok', recipeIds: withRecipe(choice.id) }
  }

  if (cartCost(recipeIds, storeId, people) > budgetCents) {
    const tier = costed.find((t) => t.length > 0)
    if (tier) {
      const cheapest = tier.reduce((a, b) => (b.total < a.total ? b : a))
      return { status: 'over', recipeIds: withRecipe(cheapest.id) }
    }
  }
  return { status: 'none', recipeIds }
}
