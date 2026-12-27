import ingredients from '../data/ingredients.json'
import recipes from '../data/recipes.json'
import { macrosOf } from './nutrition.js'

// Tous les montants sont manipulés en centimes (entiers) pour comparer
// le panier au budget sans erreur d'arrondi.
// Un repas du plan est { recipeId, portions } ; les recettes sont écrites pour une portion.

export const ingredientById = new Map(ingredients.map((i) => [i.id, i]))
export const recipeById = new Map(recipes.map((r) => [r.id, r]))

const SEARCH_TRIES = 40
const PLANS_COMPARED = 6
const PLANS_COMPARED_PROTEIN = 30
// Garde-fou si la base de recettes grandit beaucoup : la recherche exacte
// s'arrête là et on garde le meilleur panier trouvé.
const MAX_STEPS = 200_000

const toCents = (euros) => Math.round(euros * 100)

// La marge absorbe les erreurs de virgule flottante (0,1 + 0,2 > 0,3).
const packsNeeded = (qty, size) => Math.ceil(qty / size - 1e-9)

export const estimatedPrice = (ingredientId, storeId) => toCents(ingredientById.get(ingredientId).prices[storeId])

/**
 * Ce que coûte chaque ingrédient pour cet utilisateur : prix corrigé à la main
 * s'il existe, sinon estimation du magasin, et rien s'il est déjà à la maison.
 */
export function createMarket({ storeId, customPrices = {}, pantry = [] }) {
  const own = customPrices[storeId] ?? {}
  const stock = new Set(pantry)
  const priceOf = (id) => own[id] ?? estimatedPrice(id, storeId)
  return {
    storeId,
    priceOf,
    inStock: (id) => stock.has(id),
    isCustom: (id) => own[id] !== undefined,
    costOf: (id) => (stock.has(id) ? 0 : priceOf(id)),
  }
}

export const toMeals = (recipeIds, portions) => recipeIds.map((recipeId) => ({ recipeId, portions }))

export function filterRecipes(filters = []) {
  return recipes.filter((r) => filters.every((f) => r.tags.includes(f)))
}

/** Une recette ne revient plusieurs fois que si le filtre laisse trop peu de choix. */
const maxRepeats = (poolSize, meals) => Math.ceil(meals / poolSize)

/**
 * Panier réel : quantités cumulées entre recettes, puis arrondies au conditionnement.
 * `items` est à acheter ; `stock` est déjà à la maison et ne coûte rien.
 */
export function buildCart(meals, market) {
  const needs = new Map()
  for (const { recipeId, portions } of meals) {
    for (const { id, qty } of recipeById.get(recipeId).ingredients) {
      needs.set(id, (needs.get(id) ?? 0) + qty * portions)
    }
  }
  const items = []
  const stock = []
  for (const [id, qty] of needs) {
    const ingredient = ingredientById.get(id)
    if (market.inStock(id)) {
      stock.push({ ingredient, qty })
    } else {
      const packs = packsNeeded(qty, ingredient.pack.size)
      items.push({ ingredient, qty, packs, cost: packs * market.priceOf(id) })
    }
  }
  return { items, stock, total: items.reduce((sum, i) => sum + i.cost, 0) }
}

export const cartCost = (meals, market) => buildCart(meals, market).total

/** Prix de la quantité réellement consommée dans une portion, hors ingrédients déjà en stock. */
export function portionCost(recipe, market) {
  const cents = recipe.ingredients.reduce(
    (sum, { id, qty }) => sum + (qty / ingredientById.get(id).pack.size) * market.costOf(id),
    0,
  )
  return Math.round(cents)
}

export function summarize(meals, market) {
  const { items, stock, total } = buildCart(meals, market)
  const portions = meals.reduce((sum, m) => sum + m.portions, 0)
  const separate = meals.reduce((sum, meal) => sum + cartCost([meal], market), 0)
  return {
    items,
    stock,
    total,
    portions,
    perPortion: Math.round(total / portions),
    // Ce que coûteraient les mêmes repas si on faisait les courses recette par recette.
    savings: separate - total,
  }
}

/**
 * Mélange où un poids plus fort donne plus de chances de sortir en premier.
 * À poids égaux, c'est un mélange ordinaire.
 */
function shuffle(list, random, weightOf = () => 1) {
  return list
    .map((item) => ({ item, rank: -Math.log(1 - random()) / weightOf(item) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item)
}

const pick = (list, random) => list[Math.floor(random() * list.length)]

/**
 * Poids d'une recette dans les tirages. Avec la priorité aux protéines, il suit
 * les grammes de protéines par euro, au carré pour marquer nettement l'écart.
 */
function createWeight(market, proteinFocus) {
  if (!proteinFocus) return () => 1
  return (recipeId) => {
    // Plancher à 20 centimes : une recette entièrement en stock ne doit pas écraser les autres.
    const cost = Math.max(20, portionCost(recipeById.get(recipeId), market))
    return (macrosOf(recipeId).protein / cost) ** 2
  }
}

const ingredientIndex = new Map(ingredients.map((ingredient, i) => [ingredient.id, i]))
const packSizes = ingredients.map((i) => i.pack.size)
const recipeLines = new Map(
  recipes.map((r) => [r.id, r.ingredients.map(({ id, qty }) => ({ i: ingredientIndex.get(id), qty }))]),
)

/** Panier modifiable recette par recette, pour tester des milliers d'échanges rapidement. */
function createBasket(market, people) {
  const prices = ingredients.map((i) => market.costOf(i.id))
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
function findCheap(poolIds, count, market, people, repeats) {
  let best = null
  for (const seed of poolIds) {
    const basket = createBasket(market, people)
    const ids = [seed]
    basket.add(seed)
    while (ids.length < count) {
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
 * Panier le moins cher possible pour `count` recettes de `people` portions : on
 * explore toutes les combinaisons en abandonnant une piste dès que son total,
 * plus le surcoût minimal des repas restants, ne peut plus battre le meilleur
 * prix connu. C'est la partie lente : si un panier à `enough` centimes ou moins
 * suffit, on rend le premier trouvé.
 */
export function findCheapest(poolIds, count, market, people = 1, enough = 0) {
  const repeats = maxRepeats(poolIds.length, count)
  let best = findCheap(poolIds, count, market, people, repeats)
  if (best.total <= enough) return best

  const order = poolIds
    .map((id) => ({ id, cost: cartCost(toMeals([id], people), market) }))
    .sort((a, b) => a.cost - b.cost)
    .map((r) => r.id)
  const basket = createBasket(market, people)
  const minExtra = createMinExtra(basket, poolIds, repeats, people)
  const ids = []
  let steps = 0

  const explore = (from, timesUsed) => {
    if (best.total <= enough || ++steps > MAX_STEPS) return
    const left = count - ids.length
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
function randomPlanWithin(budget, poolIds, count, market, people, random, weightOf) {
  const repeats = maxRepeats(poolIds.length, count)
  const ids = []
  while (ids.length < count) {
    ids.push(...shuffle(poolIds, random, weightOf).slice(0, count - ids.length))
  }
  const basket = createBasket(market, people)
  ids.forEach(basket.add)
  while (basket.total > budget) {
    const swaps = cheaperSwaps(ids, basket, poolIds, repeats)
    if (swaps.length === 0) return null
    // Choisir parmi les meilleurs échanges garde des menus variés d'un tirage à l'autre.
    applySwap(ids, basket, pick(swaps.slice(0, 5), random))
  }
  return ids
}

/** Part du prix évitée en partageant les ingrédients (moins de restes). */
function sharingScore(meals, market) {
  const { savings, total } = summarize(meals, market)
  return savings / Math.max(1, savings + total)
}

/**
 * Protéines par euro du panier réel. Rester sous l'objectif par portion coûte cher
 * (puissance 4) : on préfère payer un peu plus pour l'atteindre quand le budget le permet.
 */
function proteinScore(meals, market, target) {
  const protein = meals.reduce((sum, m) => sum + macrosOf(m.recipeId).protein * m.portions, 0)
  const portions = meals.reduce((sum, m) => sum + m.portions, 0)
  const reached = target > 0 ? Math.min(1, protein / portions / target) : 1
  return (protein / Math.max(1, cartCost(meals, market))) * reached ** 4
}

/**
 * Génère un plan de `count` repas de `people` portions.
 * proteinFocus : privilégier les recettes au meilleur rapport protéines/prix ;
 * proteinTarget : grammes de protéines visés par portion (0 = pas d'objectif).
 * status : 'ok' (budget respecté) | 'over' (impossible : panier le moins cher, minCost centimes)
 *          | 'empty' (aucune recette)
 */
export function generatePlan({
  budget,
  count,
  people = 1,
  filters = [],
  market,
  proteinFocus = false,
  proteinTarget = 0,
  random = Math.random,
}) {
  const poolIds = filterRecipes(filters).map((r) => r.id)
  if (poolIds.length === 0) return { status: 'empty', meals: [] }

  const budgetCents = toCents(budget)
  const cheapest = findCheapest(poolIds, count, market, people, budgetCents)
  if (cheapest.total > budgetCents) {
    return { status: 'over', meals: toMeals(cheapest.recipeIds, people), minCost: cheapest.total }
  }

  // Parmi plusieurs menus qui tiennent dans le budget, garder le plus économe en
  // restes ou, avec la priorité aux protéines, celui qui en donne le plus par euro.
  const weightOf = createWeight(market, proteinFocus)
  const wanted = proteinFocus ? PLANS_COMPARED_PROTEIN : PLANS_COMPARED
  let best = null
  let found = 0
  for (let i = 0; i < SEARCH_TRIES && found < wanted; i++) {
    const ids = randomPlanWithin(budgetCents, poolIds, count, market, people, random, weightOf)
    if (!ids) continue
    found++
    const meals = toMeals(ids, people)
    const score = proteinFocus ? proteinScore(meals, market, proteinTarget) : sharingScore(meals, market)
    if (!best || score > best.score) best = { meals, score }
  }
  return { status: 'ok', meals: best?.meals ?? toMeals(shuffle(cheapest.recipeIds, random), people) }
}

/**
 * Remplace une seule recette du plan, en gardant son nombre de portions.
 * status : 'ok' | 'over' (le plan dépassait déjà le budget : alternative la moins chère)
 *          | 'none' (rien ne tient dans le budget) | 'exhausted' (toutes les recettes du filtre servent déjà)
 */
export function replaceMeal({
  meals,
  index,
  budget,
  filters = [],
  rejected = [],
  market,
  proteinFocus = false,
  random = Math.random,
}) {
  const budgetCents = toCents(budget)
  const current = meals[index].recipeId
  const others = meals.filter((_, i) => i !== index).map((m) => m.recipeId)
  const poolIds = filterRecipes(filters).map((r) => r.id)
  const repeats = maxRepeats(poolIds.length, meals.length)
  const candidates = poolIds.filter((id) => id !== current && countOf(others, id) < repeats)
  if (candidates.length === 0) return { status: 'exhausted', meals }

  const unused = candidates.filter((id) => !others.includes(id))
  const fresh = unused.filter((id) => !rejected.includes(id))
  // Recettes jamais écartées d'abord (au hasard), puis déjà écartées (la plus ancienne en premier).
  // Un doublon seulement s'il ne reste rien d'autre.
  const tiers = unused.length > 0 ? [fresh, unused] : [candidates]

  const withRecipe = (recipeId) => meals.map((meal, i) => (i === index ? { ...meal, recipeId } : meal))
  const costed = tiers.map((ids) => ids.map((id) => ({ id, total: cartCost(withRecipe(id), market) })))

  const weightOf = createWeight(market, proteinFocus)
  const oldestRejection = (list) =>
    list.reduce((a, b) => (rejected.lastIndexOf(b.id) < rejected.lastIndexOf(a.id) ? b : a))
  for (const tier of costed) {
    const affordable = tier.filter((c) => c.total <= budgetCents)
    if (affordable.length === 0) continue
    const never = affordable.filter((c) => !rejected.includes(c.id))
    const choice = never.length > 0 ? shuffle(never, random, (c) => weightOf(c.id))[0] : oldestRejection(affordable)
    return { status: 'ok', meals: withRecipe(choice.id) }
  }

  if (cartCost(meals, market) > budgetCents) {
    const tier = costed.find((t) => t.length > 0)
    const cheapest = tier.reduce((a, b) => (b.total < a.total ? b : a))
    return { status: 'over', meals: withRecipe(cheapest.id) }
  }
  return { status: 'none', meals }
}
