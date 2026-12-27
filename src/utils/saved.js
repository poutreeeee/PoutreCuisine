import {
  AISLES,
  BUDGET,
  FILTERS,
  GOAL_KCAL,
  GOAL_PROTEIN,
  MAX_PRICE_CENTS,
  MEALS,
  MEALS_PER_DAY,
  PEOPLE,
  PORTIONS,
  STORES,
} from '../data/options.js'
import { ingredientById, recipeById } from './planner.js'

// Relecture des données sauvegardées. Chaque fonction renvoie une valeur saine,
// ou undefined pour repartir de la valeur par défaut. Une entrée devenue
// inconnue (ingrédient retiré…) est écartée sans perdre le reste.

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const isBetween = (n, { min, max }) => Number.isFinite(n) && n >= min && n <= max
const isCount = (n, limits) => Number.isInteger(n) && isBetween(n, limits)
const isPrice = (n) => isCount(n, { min: 0, max: MAX_PRICE_CENTS })

const isRequest = (r) =>
  isObject(r) &&
  isBetween(r.budget, BUDGET) &&
  STORES.some((s) => s.id === r.storeId) &&
  isCount(r.people, PEOPLE) &&
  Array.isArray(r.filters) &&
  r.filters.every((id) => FILTERS.some((f) => f.id === id))

export const revivePrefs = (p) => (isRequest(p) && isCount(p.meals, MEALS) ? p : undefined)

export function revivePlan(p) {
  if (!isRequest(p) || !Array.isArray(p.rejected)) return undefined
  // Avant les portions par recette, un plan n'avait qu'une liste `recipeIds`.
  const { recipeIds, ...plan } = p
  const meals = plan.meals ?? recipeIds?.map((recipeId) => ({ recipeId, portions: p.people }))
  const isMeal = (m) => isObject(m) && recipeById.has(m.recipeId) && isCount(m.portions, PORTIONS)
  if (!Array.isArray(meals) || meals.length === 0 || !meals.every(isMeal)) return undefined
  return { ...plan, meals, minCost: plan.minCost ?? null }
}

export const reviveChecked = (c) => (isObject(c) ? c : undefined)

export const revivePantry = (list) => (Array.isArray(list) ? list.filter((id) => ingredientById.has(id)) : undefined)

export function revivePrices(prices) {
  if (!isObject(prices)) return undefined
  return Object.fromEntries(
    STORES.filter(({ id }) => isObject(prices[id])).map(({ id }) => [
      id,
      Object.fromEntries(Object.entries(prices[id]).filter(([key, cents]) => ingredientById.has(key) && isPrice(cents))),
    ]),
  )
}

export const DEFAULT_NUTRITION = { show: false, mealsPerDay: 2, goalKcal: null, goalProtein: null }

export function reviveNutrition(n) {
  if (!isObject(n)) return undefined
  return {
    show: n.show === true,
    mealsPerDay: isCount(n.mealsPerDay, MEALS_PER_DAY) ? n.mealsPerDay : DEFAULT_NUTRITION.mealsPerDay,
    goalKcal: isCount(n.goalKcal, GOAL_KCAL) ? n.goalKcal : null,
    goalProtein: isCount(n.goalProtein, GOAL_PROTEIN) ? n.goalProtein : null,
  }
}

export function reviveExtras(list) {
  if (!Array.isArray(list)) return undefined
  return list.filter(
    (e) =>
      isObject(e) &&
      typeof e.id === 'string' &&
      typeof e.name === 'string' &&
      e.name !== '' &&
      AISLES.includes(e.aisle) &&
      (e.cents === null || isPrice(e.cents)),
  )
}
