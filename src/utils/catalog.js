import ingredients from '../data/ingredients.json'
import rawRecipes from '../data/recipes.json'
import { EQUIPMENT, FAMILIES } from '../data/options.js'

// Tous les montants sont manipulés en centimes (entiers) pour comparer
// le panier au budget sans erreur d'arrondi.

export const ingredientById = new Map(ingredients.map((i) => [i.id, i]))

const isMeasured = (unit) => unit === 'g' || unit === 'ml'
const MACROS = ['kcal', 'protein', 'carbs', 'fat']

/** Somme de [{ macros, times }]. */
export const sumMacros = (parts) =>
  Object.fromEntries(MACROS.map((key) => [key, parts.reduce((sum, { macros, times = 1 }) => sum + macros[key] * times, 0)]))

/** Valeurs pour 100 g ou 100 ml ; pour 1 unité quand l'ingrédient se compte (œuf, tranche, gousse…). */
const macrosOfLines = (lines) =>
  sumMacros(
    lines.map(({ id, qty }) => {
      const { unit, nutrition } = ingredientById.get(id)
      return { macros: nutrition, times: isMeasured(unit) ? qty / 100 : qty }
    }),
  )

const isVegetarian = (lines) =>
  lines.every(({ id }) => id !== 'parmesan' && !['porc', 'viande', 'poisson'].includes(ingredientById.get(id).family))

// « Riche en protéines » : grammes par portion, selon le moment de la journée.
const PROTEIN_RICH = { repas: 30, petit_dejeuner: 18, collation: 10 }

export const recipes = rawRecipes.map((raw) => {
  const lines = Object.entries(raw.ingredients).map(([id, qty]) => ({ id, qty }))
  const kind = raw.slot ?? 'repas'
  return {
    id: raw.id,
    name: raw.name,
    kind,
    lines,
    optional: raw.optional ?? [],
    methods: raw.methods.map((method) => ({ ...method, key: method.with.join('+') || 'froid' })),
    plate: raw.plate,
    vegetarian: isVegetarian(lines),
    proteinRich: macrosOfLines(lines).protein >= PROTEIN_RICH[kind],
  }
})

export const recipeById = new Map(recipes.map((r) => [r.id, r]))

export const estimatedPrice = (ingredientId, storeId) => Math.round(ingredientById.get(ingredientId).prices[storeId] * 100)

/** Ce qui ne se coupe pas : une assiette plus grande prend un œuf entier de plus. */
const WHOLE = new Set(['oeuf', 'jambon', 'chipolatas', 'pain_de_mie', 'tortillas', 'ail'])

function resize({ id, qty }, size) {
  if (size === 1) return qty
  const wanted = qty * size
  const { unit, pack } = ingredientById.get(id)
  if (WHOLE.has(id)) return Math.max(1, Math.round(wanted))
  // Deux boîtes de 112 g restent deux boîtes : 225 g en demanderaient une troisième.
  const packs = Math.round(wanted / pack.size) * pack.size
  if (isMeasured(unit) && packs > 0 && Math.abs(packs - wanted) <= 2.5) return packs
  if (!isMeasured(unit)) return Math.max(0.25, Math.round(wanted * 4) / 4)
  return wanted < 20 ? Math.max(1, Math.round(wanted)) : Math.round(wanted / 5) * 5
}

const METHOD_NAMES = new Map(EQUIPMENT.map((e) => [e.id, e.method]))

/** « À l'airfryer », « Sans cuisson » : l'appareil principal est le premier de la liste. */
export const methodName = (method) => {
  const main = method.with.find((id) => id === 'airfryer' || id === 'four') ?? method.with[0]
  return main ? METHOD_NAMES.get(main) : 'Sans cuisson'
}

/**
 * Une étape sans les ingrédients retirés. Dans recipes.json, `[la tomate|oignon=l'oignon]` est une
 * énumération et `{citron: et arroser de citron}` un bout de phrase : ce qui porte le nom d'un
 * ingrédient facultatif disparaît avec lui. Renvoie une chaîne vide s'il n'y a plus rien à faire.
 */
export function writeStep(step, removed = new Set()) {
  let isEmpty = false
  const text = step
    .replace(/\{(\w+):([^}]*)\}/g, (_, id, part) => (removed.has(id) ? '' : part))
    .replace(/\[([^\]]*)\]/g, (_, list) => {
      const items = list
        .split('|')
        .map((item) => item.match(/^(?:(\w+)=)?(.*)$/))
        .filter(([, id]) => !removed.has(id))
        .map(([, , words]) => words)
      if (items.length === 0) isEmpty = true
      return [items.slice(0, -1).join(', '), ...items.slice(-1)].filter(Boolean).join(' et ')
    })
  return isEmpty ? '' : text
}

// Couches du dessin qui ne portent pas le nom de leur ingrédient.
const LAYER_INGREDIENT = { champignon: 'champignons', 'filet:miel': 'miel' }

/** Ingrédients et familles à éviter → identifiants d'ingrédients. */
export function expandAvoid(avoid) {
  const families = new Set(FAMILIES.filter((f) => avoid.includes(f.id)).flatMap((f) => f.families))
  return new Set(ingredients.filter((i) => avoid.includes(i.id) || families.has(i.family)).map((i) => i.id))
}

/**
 * La cuisine de cet utilisateur : prix de son magasin (corrigés à la main s'il l'a fait),
 * ce qu'il a déjà, ce qu'il n'aime pas et ses appareils. Tout le reste de l'app passe par elle.
 */
export function createKitchen({
  storeId,
  customPrices = {},
  pantry = [],
  avoid = [],
  equipment = EQUIPMENT.map((e) => e.id),
}) {
  const own = customPrices[storeId] ?? {}
  const stock = new Set(pantry)
  const avoided = expandAvoid(avoid)
  const priceOf = (id) => own[id] ?? estimatedPrice(id, storeId)
  const costOf = (id) => (stock.has(id) ? 0 : priceOf(id))

  /** Méthodes possibles avec ses appareils, la plus rapide d'abord. Toutes si aucune ne convient. */
  const methodsOf = (recipeId) => {
    const { methods } = recipeById.get(recipeId)
    const possible = methods.filter((m) => m.with.every((id) => equipment.includes(id)))
    return (possible.length > 0 ? possible : methods).toSorted((a, b) => a.time - b.time)
  }

  const isPossible = (recipe) =>
    recipe.methods.some((m) => m.with.every((id) => equipment.includes(id))) &&
    recipe.lines.every(({ id }) => !avoided.has(id) || recipe.optional.includes(id))

  const TESTS = {
    proteine: (recipe) => recipe.proteinRich,
    vegetarien: (recipe) => recipe.vegetarian,
    rapide: (recipe) => methodsOf(recipe.id)[0].time < 20,
  }

  const plates = new Map()
  /**
   * Une assiette : `size` vaut 1 pour une portion ordinaire, 1,5 pour une et demie.
   * `cents` est le prix de ce qui est mangé, pas des paquets entiers ; `layers`, le dessin.
   */
  const plateOf = (recipeId, size = 1) => {
    const key = `${recipeId} ${size}`
    if (!plates.has(key)) {
      const recipe = recipeById.get(recipeId)
      const lines = recipe.lines
        .filter(({ id }) => !avoided.has(id))
        .map((line) => ({ id: line.id, qty: resize(line, size) }))
      const cents = lines.reduce((sum, { id, qty }) => sum + (qty / ingredientById.get(id).pack.size) * costOf(id), 0)
      const layers = recipe.plate.filter((layer) => !avoided.has(LAYER_INGREDIENT[layer] ?? layer))
      plates.set(key, { lines, layers, macros: macrosOfLines(lines), cents: Math.round(cents) })
    }
    return plates.get(key)
  }

  return {
    storeId,
    priceOf,
    costOf,
    inStock: (id) => stock.has(id),
    isCustom: (id) => own[id] !== undefined,
    methodsOf,
    /** Méthode choisie pour ce repas, sinon la plus rapide. */
    methodOf: ({ recipeId, method }) => {
      const methods = methodsOf(recipeId)
      return methods.find((m) => m.key === method) ?? methods[0]
    },
    /** Étapes d'une méthode, sans ce qui a été retiré de la recette. */
    stepsOf: (method) => method.steps.map((step) => writeStep(step, avoided)).filter(Boolean),
    plateOf,
    /** Ingrédients facultatifs retirés de la recette parce qu'il ne les aime pas. */
    withoutOf: (recipeId) => recipeById.get(recipeId).lines.filter(({ id }) => avoided.has(id)).map(({ id }) => id),
    /** Quantités à cuisiner pour un repas : son assiette, puis une portion ordinaire par autre convive. */
    linesOf: ({ recipeId, portions, size }) => {
      const others = plateOf(recipeId).lines
      return plateOf(recipeId, size).lines.map(({ id, qty }, i) => ({ id, qty: qty + others[i].qty * (portions - 1) }))
    },
    pool: (kind, filters = []) =>
      recipes.filter((r) => r.kind === kind && isPossible(r) && filters.every((f) => TESTS[f](r))).map((r) => r.id),
  }
}
