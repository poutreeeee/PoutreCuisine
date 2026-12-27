import {
  ACTIVITIES,
  AGE,
  AISLES,
  BUDGET,
  DAYS,
  EQUIPMENT,
  FAMILIES,
  FILTERS,
  GOALS,
  GOAL_KCAL,
  GOAL_PROTEIN,
  HEIGHT,
  MAX_PRICE_CENTS,
  PEOPLE,
  PORTIONS,
  PROTEIN,
  SEXES,
  SIZE,
  SLOTS,
  STARTS,
  STORES,
  WEIGHT,
} from '../data/options.js'
import { ingredientById, recipeOf } from './catalog.js'
import { dailyNeeds, withMacros } from './coach.js'
import { isIsoDate } from './dates.js'

// Relecture des données sauvegardées. Chaque fonction renvoie une valeur saine,
// ou undefined pour repartir de la valeur par défaut. Une entrée devenue
// inconnue (ingrédient retiré…) est écartée sans perdre le reste.

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const isBetween = (n, { min, max }) => Number.isFinite(n) && n >= min && n <= max
const isCount = (n, limits) => Number.isInteger(n) && isBetween(n, limits)
const isPrice = (n) => isCount(n, { min: 0, max: MAX_PRICE_CENTS })
const isIn = (list) => (id) => list.some((item) => item.id === id)
const known = (ids, isKnown) => (Array.isArray(ids) ? [...new Set(ids)].filter(isKnown) : undefined)
const isAvoidable = (id) => ingredientById.has(id) || isIn(FAMILIES)(id)

export const DEFAULT_PREFS = {
  mode: 'budget',
  budget: 40,
  storeId: 'lidl',
  days: 7,
  startOn: 'aujourdhui',
  slots: ['dejeuner', 'diner'],
  people: 1,
  filters: [],
  avoid: [],
  equipment: ['plaques', 'four', 'micro_ondes'],
}

/** Réglages communs au formulaire et au plan, réparés champ par champ. */
function reviveSettings(p) {
  const slots = known(p.slots, isIn(SLOTS))
  return {
    mode: p.mode === 'coach' ? 'coach' : 'budget',
    budget: isBetween(p.budget, BUDGET) ? p.budget : DEFAULT_PREFS.budget,
    storeId: isIn(STORES)(p.storeId) ? p.storeId : DEFAULT_PREFS.storeId,
    days: isCount(p.days, DAYS) ? p.days : DEFAULT_PREFS.days,
    slots: slots?.length > 0 ? slots : DEFAULT_PREFS.slots,
    people: isCount(p.people, PEOPLE) ? p.people : DEFAULT_PREFS.people,
    filters: known(p.filters, isIn(FILTERS)) ?? [],
    avoid: known(p.avoid, isAvoidable) ?? [],
    equipment: known(p.equipment, isIn(EQUIPMENT)) ?? DEFAULT_PREFS.equipment,
  }
}

export function revivePrefs(p) {
  if (!isObject(p)) return undefined
  // Avant les jours, on choisissait un nombre de repas : deux par jour.
  const days = p.days ?? (isCount(p.meals, { min: 1, max: 28 }) ? Math.ceil(p.meals / 2) : undefined)
  return { ...reviveSettings({ ...p, days }), startOn: isIn(STARTS)(p.startOn) ? p.startOn : DEFAULT_PREFS.startOn }
}

/** Les premières versions enregistraient une simple suite de repas, sans jour ni moment. */
function datedMeals(p) {
  const meals = p.meals ?? p.recipeIds?.map((recipeId) => ({ recipeId, portions: p.people }))
  if (!Array.isArray(meals) || p.days !== undefined) return { meals, days: p.days, slots: p.slots }
  return {
    days: Math.ceil(meals.length / 2),
    slots: DEFAULT_PREFS.slots,
    meals: meals.map((meal, i) => ({ ...meal, day: Math.floor(i / 2), slot: i % 2 === 0 ? 'dejeuner' : 'diner', size: 1 })),
  }
}

export function revivePlan(p) {
  if (!isObject(p)) return undefined
  const { meals, days, slots } = datedMeals(p)
  const plan = reviveSettings({ ...p, days, slots })
  const isMeal = (m) =>
    isObject(m) &&
    isCount(m.day, { min: 0, max: plan.days - 1 }) &&
    plan.slots.includes(m.slot) &&
    recipeOf(m.recipeId) !== undefined &&
    isCount(m.portions, PORTIONS) &&
    isBetween(m.size, SIZE) &&
    (m.protein === undefined || isBetween(m.protein, PROTEIN))
  if (!Array.isArray(meals) || meals.length === 0 || !meals.every(isMeal)) return undefined
  const needs = isObject(p.needs) && isCount(p.needs.kcal, GOAL_KCAL) && isBetween(p.needs.protein, GOAL_PROTEIN) ? p.needs : null
  return {
    ...plan,
    // Les menus d'avant les dates n'en ont pas : leurs jours sont numérotés.
    start: isIsoDate(p.start) ? p.start : null,
    mode: needs ? plan.mode : 'budget',
    needs,
    meals,
    minCost: Number.isFinite(p.minCost) ? p.minCost : null,
    rejected: reviveRecipes(p.rejected) ?? [],
  }
}

export const reviveRecipes = (list) => known(list, (id) => typeof id === 'string' && recipeOf(id) !== undefined)

export const reviveChecked = (c) => (isObject(c) ? c : undefined)

export const revivePantry = (list) => known(list, (id) => ingredientById.has(id))

export function revivePrices(prices) {
  if (!isObject(prices)) return undefined
  return Object.fromEntries(
    STORES.filter(({ id }) => isObject(prices[id])).map(({ id }) => [
      id,
      Object.fromEntries(Object.entries(prices[id]).filter(([key, cents]) => ingredientById.has(key) && isPrice(cents))),
    ]),
  )
}

/** `source` : d'où viennent les objectifs du coach ('bilan', 'chiffres' saisis à la main, ou rien encore). */
export const DEFAULT_NUTRITION = { show: false, source: null, goalKcal: null, goalProtein: null }

export function reviveNutrition(n) {
  if (!isObject(n)) return undefined
  const goalKcal = isCount(n.goalKcal, GOAL_KCAL) ? n.goalKcal : null
  const goalProtein = isCount(n.goalProtein, GOAL_PROTEIN) ? n.goalProtein : null
  const hasGoals = goalKcal !== null && goalProtein !== null
  // Avant le coach, les objectifs étaient toujours saisis à la main.
  const source = n.source === 'bilan' ? 'bilan' : hasGoals && n.source !== null ? 'chiffres' : null
  return { show: n.show === true, source, goalKcal, goalProtein }
}

export const DEFAULT_PROFILE = { goal: 'stable', sex: 'neutre', age: 30, height: 168, weight: 65, activity: 'leger' }

export function reviveProfile(p) {
  const isValid =
    isObject(p) &&
    isIn(GOALS)(p.goal) &&
    isIn(SEXES)(p.sex) &&
    isCount(p.age, AGE) &&
    isCount(p.height, HEIGHT) &&
    isBetween(p.weight, WEIGHT) &&
    isIn(ACTIVITIES)(p.activity)
  return isValid ? p : undefined
}

/** Besoins du coach, ou null tant que ni le bilan ni les chiffres ne sont remplis. */
export function needsFrom({ source, goalKcal, goalProtein }, profile) {
  if (source === 'chiffres' && goalKcal !== null && goalProtein !== null) {
    return withMacros({ kcal: goalKcal, protein: goalProtein })
  }
  return source === 'bilan' && profile ? dailyNeeds(profile) : null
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
