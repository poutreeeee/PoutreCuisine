import ingredients from '../data/ingredients.json'
import rawRecipes from '../data/recipes.json'
import { EQUIPMENT, FAMILIES, PROTEIN, SIZE } from '../data/options.js'
import { improvisedFrom } from './improvise.js'

// Tous les montants sont manipulés en centimes (entiers) pour comparer
// le panier au budget sans erreur d'arrondi.

export const ingredientById = new Map(ingredients.map((i) => [i.id, i]))

const isMeasured = (unit) => unit === 'g' || unit === 'ml'
const clamp = (n, { min, max }) => Math.min(max, Math.max(min, n))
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

// Le parmesan est fait avec de la présure animale, et le pesto avec du parmesan.
const ANIMAL_RENNET = new Set(['parmesan', 'pesto'])
export const isVegetarian = (id) => !ANIMAL_RENNET.has(id) && !['porc', 'viande', 'poisson'].includes(ingredientById.get(id).family)

// « Riche en protéines » : grammes par assiette, selon le moment de la journée.
const PROTEIN_RICH = { repas: 30, petit_dejeuner: 18, collation: 10 }
// En dessous de cette part des protéines du plat, un fromage ou un œuf n'est qu'un accompagnement.
const MAIN_SHARE = 0.2

/**
 * Prépare une recette de recipes.json. Le rôle de chaque ingrédient dit comment il suit une assiette
 * ajustée : `proteine` suit les protéines voulues, `base` les calories, `legume` ne diminue jamais.
 */
function toRecipe(raw) {
  const all = Object.entries(raw.ingredients).map(([id, qty]) => ({ id, qty }))
  const { protein } = macrosOfLines(all)
  const lines = all.map((line) => {
    const { role } = ingredientById.get(line.id)
    const isMain = role === 'proteine' && macrosOfLines([line]).protein >= protein * MAIN_SHARE
    return { ...line, role: isMain ? 'proteine' : role === 'legume' ? 'legume' : 'base' }
  })
  const kind = raw.slot ?? 'repas'
  return {
    id: raw.id,
    name: raw.name,
    kind,
    lines,
    optional: raw.optional ?? [],
    methods: raw.methods.map((method) => ({ ...method, key: method.with.join('+') || 'froid' })),
    plate: raw.plate,
    vegetarian: lines.every(({ id }) => isVegetarian(id)),
    proteinRich: protein >= PROTEIN_RICH[kind],
    isImprovised: raw.isImprovised === true,
  }
}

export const recipes = rawRecipes.map(toRecipe)

const byId = new Map(recipes.map((r) => [r.id, r]))

/** Une recette du livre, ou un plat improvisé recréé à partir de son identifiant. undefined si inconnue. */
export function recipeOf(id) {
  if (!byId.has(id)) {
    const raw = improvisedFrom(id)
    if (raw) byId.set(id, toRecipe(raw))
  }
  return byId.get(id)
}

export const estimatedPrice = (ingredientId, storeId) => Math.round(ingredientById.get(ingredientId).prices[storeId] * 100)

/** Ce qui ne se coupe pas : une assiette plus grande prend un œuf entier de plus. */
const WHOLE = new Set(['oeuf', 'jambon', 'chipolatas', 'pain_de_mie', 'tortillas', 'galettes_riz', 'ail', 'merguez', 'pain_burger', 'endives'])

// Au-delà, l'assiette ne ressemble plus à un plat : l'app préfère en choisir un autre.
const MOST = {
  oeuf: 5, jambon: 5, chipolatas: 4, merguez: 4, saumon_fume: 120, haricots_blancs: 300, reblochon: 130, tofu: 300, thon: 224, sardines: 190, maquereaux: 230,
  lentilles: 130, lentilles_corail: 130, pois_chiches: 300, haricots_rouges: 300,
  mozzarella: 190, feta: 120, chevre: 110, emmental: 90, parmesan: 50, ricotta: 250, cottage: 350, lardons: 140,
  skyr: 450, yaourt: 450, fromage_blanc: 500,
  spaghetti: 180, penne: 180, riz: 170, semoule: 170, boulgour: 170, quinoa: 170, nouilles: 170, polenta: 150,
  vermicelles: 150, pate_pizza: 300, pain_burger: 2, muesli: 130, pesto: 50,
  gnocchi: 450, pomme_de_terre: 600, flocons_avoine: 130, pain_de_mie: 6, tortillas: 4, galettes_riz: 6,
  huile_olive: 25, huile_tournesol: 25, beurre: 25, lait_coco: 220, creme: 90,
}
const MOST_IN_FAMILY = { viande: 270, porc: 270, poisson: 270 }
const mostOf = (id) => MOST[id] ?? MOST_IN_FAMILY[ingredientById.get(id).family] ?? Infinity

const FRESH = new Set(['Frais', 'Fruits & Légumes'])

// Une petite assiette garde ses légumes ; une grande n'en double pas la quantité.
const VEGETABLES = { min: 1, max: 1.5 }
const factorOf = (role, { size, protein }) => (role === 'proteine' ? protein : role === 'legume' ? clamp(size, VEGETABLES) : size)

function resize({ id, qty }, factor) {
  if (factor === 1) return qty
  const wanted = Math.min(qty * factor, Math.max(qty, mostOf(id)))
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
  return new Set(ingredients.filter((i) => avoid.includes(i.id) || [i.family].flat().some((f) => families.has(f))).map((i) => i.id))
}

const roundStep = (n) => Math.round(n / SIZE.step) * SIZE.step
const tidy = (n) => Math.round(roundStep(n) * 100) / 100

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
    const { methods } = recipeOf(recipeId)
    const possible = methods.filter((m) => m.with.every((id) => equipment.includes(id)))
    return (possible.length > 0 ? possible : methods).toSorted((a, b) => a.time - b.time)
  }

  /** Facultatif et évité : retiré de la recette. Le reste y est toujours écrit, même si on l'évite. */
  const isRemoved = (recipe, id) => avoided.has(id) && recipe.optional.includes(id)
  /** Ingrédients évités dont le plat ne peut pas se passer. */
  const conflictsOf = (recipeId) => {
    const recipe = recipeOf(recipeId)
    return recipe.lines.map(({ id }) => id).filter((id) => avoided.has(id) && !isRemoved(recipe, id))
  }

  const isPossible = (recipe) =>
    recipe.methods.some((m) => m.with.every((id) => equipment.includes(id))) && conflictsOf(recipe.id).length === 0

  const TESTS = {
    proteine: (recipe) => recipe.proteinRich,
    vegetarien: (recipe) => recipe.vegetarian,
    rapide: (recipe) => methodsOf(recipe.id)[0].time < 20,
  }

  const plates = new Map()
  /**
   * Une assiette : `size` multiplie l'accompagnement et `protein` la source de protéines (1 = recette
   * telle qu'écrite). `cents` est le prix de ce qui est mangé, pas des paquets entiers ; `layers`, le dessin.
   */
  const plateOf = ({ recipeId, size = 1, protein = size }) => {
    const key = `${recipeId} ${size} ${protein}`
    if (!plates.has(key)) {
      const recipe = recipeOf(recipeId)
      const lines = recipe.lines
        .filter(({ id }) => !isRemoved(recipe, id))
        .map((line) => ({ id: line.id, qty: resize(line, factorOf(line.role, { size, protein })) }))
      const cents = lines.reduce((sum, { id, qty }) => sum + (qty / ingredientById.get(id).pack.size) * costOf(id), 0)
      plates.set(key, { lines, macros: macrosOfLines(lines), cents: Math.round(cents) })
    }
    return plates.get(key)
  }

  const drawings = new Map()
  /** Couches du dessin, sans ce qui a été retiré. Toujours le même tableau pour une même recette. */
  const layersOf = (recipeId) => {
    if (!drawings.has(recipeId)) {
      const recipe = recipeOf(recipeId)
      drawings.set(recipeId, recipe.plate.filter((layer) => !isRemoved(recipe, LAYER_INGREDIENT[layer] ?? layer)))
    }
    return drawings.get(recipeId)
  }

  const parts = new Map()
  /** Ce qu'apportent les protéines, les légumes et l'accompagnement d'une recette, et la plus grosse part de protéines possible. */
  const partsOf = (recipeId) => {
    if (!parts.has(recipeId)) {
      const recipe = recipeOf(recipeId)
      const lines = recipe.lines.filter(({ id }) => !isRemoved(recipe, id))
      const of = (role) => lines.filter((line) => line.role === role)
      const main = of('proteine')
      parts.set(recipeId, {
        main: macrosOfLines(main),
        vegetables: macrosOfLines(of('legume')),
        base: macrosOfLines(of('base')),
        most: Math.max(1, Math.min(PROTEIN.max, ...main.map(({ id, qty }) => mostOf(id) / qty))),
      })
    }
    return parts.get(recipeId)
  }

  /**
   * L'assiette qui apporte `target` ({ kcal, protein }) : la viande, le poisson ou les légumineuses
   * suivent les protéines, l'accompagnement complète les calories. Renvoie { size, protein }.
   */
  const fit = (recipeId, target) => {
    const { main, vegetables, base, most } = partsOf(recipeId)
    const limits = { min: PROTEIN.min, max: most }
    // Sans vraie source de protéines à ajuster, toute l'assiette grandit d'un bloc.
    const adjustable = main.protein > 0 && base.kcal > 0 && main.protein / main.kcal > (1.25 * base.protein) / base.kcal
    let size = 1
    let protein = 1
    for (let turn = 0; turn < 4; turn++) {
      const greens = clamp(size, VEGETABLES)
      const kcal = target.kcal - greens * vegetables.kcal
      const grams = target.protein - greens * vegetables.protein
      if (!adjustable) {
        size = clamp(kcal / (main.kcal + base.kcal), SIZE)
        protein = main.protein > 0 && base.kcal === 0 ? clamp(kcal / main.kcal, limits) : Math.min(size, most)
        continue
      }
      // Deux inconnues, deux équations : protéines et calories.
      protein = clamp((kcal * base.protein - grams * base.kcal) / (main.kcal * base.protein - main.protein * base.kcal), limits)
      const wanted = (kcal - protein * main.kcal) / base.kcal
      size = clamp(wanted, SIZE)
      if (size !== wanted) protein = clamp((grams - size * base.protein) / main.protein, limits)
    }
    return { size: tidy(size), protein: tidy(protein) }
  }

  /**
   * La même assiette, un cran au-dessus ou au-dessous. `key` : 'protein' (par 5 g) ou 'kcal' (par 50).
   * Renvoie { size, protein }, ou null si on ne peut pas aller plus loin.
   */
  const step = (meal, key, way) => {
    const { size = 1, protein = size } = meal
    const every = key === 'protein' ? 5 : 50
    const now = Math.round(plateOf(meal).macros[key])
    const goal = way > 0 ? Math.floor(now / every + 1) * every : Math.ceil(now / every - 1) * every
    const moves = key === 'protein' ? 'protein' : 'size'
    if (moves === 'protein' && partsOf(meal.recipeId).main.protein === 0) return null
    const limits = moves === 'protein' ? { min: PROTEIN.min, max: partsOf(meal.recipeId).most } : SIZE
    let best = null
    for (let n = tidy((moves === 'protein' ? protein : size) + way * SIZE.step); n >= limits.min - 1e-9 && n <= limits.max + 1e-9; n = tidy(n + way * SIZE.step)) {
      const plate = { size, protein, [moves]: n }
      const value = Math.round(plateOf({ recipeId: meal.recipeId, ...plate }).macros[key])
      if (way * (value - now) <= 0) continue
      best = plate
      if (way * (value - goal) >= 0) break
    }
    return best
  }

  return {
    storeId,
    priceOf,
    costOf,
    inStock: (id) => stock.has(id),
    isAvoided: (id) => avoided.has(id),
    isCustom: (id) => own[id] !== undefined,
    isPossible: (recipeId) => isPossible(recipeOf(recipeId)),
    methodsOf,
    /** Méthode choisie pour ce repas, sinon la plus rapide. */
    methodOf: ({ recipeId, method }) => {
      const methods = methodsOf(recipeId)
      return methods.find((m) => m.key === method) ?? methods[0]
    },
    /** Étapes d'une méthode, sans ce qui a été retiré de la recette. */
    stepsOf: (method) => method.steps.map((step) => writeStep(step, avoided)).filter(Boolean),
    plateOf,
    layersOf,
    fit,
    step,
    /** Vrai si le plat a une source de protéines que l'on peut régler à part. */
    hasMain: (recipeId) => partsOf(recipeId).main.protein > 0,
    /** Ingrédients facultatifs retirés de la recette parce qu'il ne les aime pas. */
    withoutOf: (recipeId) => {
      const recipe = recipeOf(recipeId)
      return recipe.lines.map(({ id }) => id).filter((id) => isRemoved(recipe, id))
    },
    conflictsOf,
    /** Quantités à cuisiner pour un repas : son assiette, puis une assiette ordinaire par autre convive. */
    linesOf: (meal) => {
      const { lines } = plateOf(meal)
      if (!(meal.portions > 1)) return lines
      const others = plateOf({ recipeId: meal.recipeId }).lines
      return lines.map(({ id, qty }, i) => ({ id, qty: qty + others[i].qty * (meal.portions - 1) }))
    },
    /** Ce qu'il faudrait acheter pour cuisiner ce plat. */
    missingOf: (recipeId) => plateOf({ recipeId }).lines.map(({ id }) => id).filter((id) => !stock.has(id)),
    /** Nombre d'ingrédients frais du plat qui attendent déjà à la maison. */
    freshOf: (recipeId) => (stock.size === 0 ? 0 : plateOf({ recipeId }).lines.filter(({ id }) => stock.has(id) && FRESH.has(ingredientById.get(id).aisle)).length),
    passes: (recipeId, filters) => filters.every((f) => TESTS[f](recipeOf(recipeId))),
    pool: (kind, filters = [], banned = []) =>
      recipes.filter((r) => r.kind === kind && isPossible(r) && !banned.includes(r.id) && filters.every((f) => TESTS[f](r))).map((r) => r.id),
  }
}
