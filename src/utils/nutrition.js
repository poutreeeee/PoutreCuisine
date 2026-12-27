import ingredients from '../data/ingredients.json'
import recipes from '../data/recipes.json'

const KEYS = ['kcal', 'protein', 'carbs', 'fat']

const byId = new Map(ingredients.map((i) => [i.id, i]))

// Valeurs pour 100 g ou 100 ml ; pour 1 unité quand l'ingrédient se compte (œuf, tranche, gousse…).
const isMeasured = (unit) => unit === 'g' || unit === 'ml'

const sumMacros = (lines) =>
  Object.fromEntries(KEYS.map((key) => [key, lines.reduce((sum, { macros, times }) => sum + macros[key] * times, 0)]))

/** Macros d'une portion, calculées à partir des ingrédients. */
const recipeMacros = new Map(
  recipes.map((recipe) => [
    recipe.id,
    sumMacros(
      recipe.ingredients.map(({ id, qty }) => {
        const { unit, nutrition } = byId.get(id)
        return { macros: nutrition, times: isMeasured(unit) ? qty / 100 : qty }
      }),
    ),
  ]),
)

export const macrosOf = (recipeId) => recipeMacros.get(recipeId)

/** Moyenne d'une portion sur tout le plan : un plat cuisiné pour 3 repas compte 3 fois. */
export function averageMacros(meals) {
  const portions = meals.reduce((sum, m) => sum + m.portions, 0)
  return sumMacros(meals.map((m) => ({ macros: macrosOf(m.recipeId), times: m.portions / portions })))
}

export const scaleMacros = (macros, times) => sumMacros([{ macros, times }])
