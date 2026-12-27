import { SLOTS } from '../data/options.js'
import { createKitchen } from './catalog.js'
import { cartCost } from './planner.js'

// Raccourcis communs aux tests.

export const kitchenOf = (storeId, extra = {}) => createKitchen({ storeId, ...extra })
export const lidl = kitchenOf('lidl')
export const MAINS = ['dejeuner', 'diner']
export const EVERYTHING = SLOTS.map((s) => s.id)

export const meal = (recipeId, portions = 1, size = 1, protein = size) => ({ day: 0, slot: 'dejeuner', recipeId, portions, size, protein })
export const plate = (recipeId, size, protein) => lidl.plateOf({ recipeId, size, protein })
export const toMeals = (ids, portions = 1) => ids.map((id) => meal(id, portions))
export const cost = (ids, kitchen = lidl, portions = 1) => cartCost(toMeals(ids, portions), kitchen)
export const line = (items, id) => items.find((i) => i.ingredient.id === id)
export const idsOf = (plan) => plan.meals.map((m) => m.recipeId)
export const mostRepeated = (ids) => Math.max(...ids.map((id) => ids.filter((x) => x === id).length))
