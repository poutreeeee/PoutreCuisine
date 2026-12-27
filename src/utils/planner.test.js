import { describe, expect, it } from 'vitest'
import ingredients from '../data/ingredients.json'
import recipes from '../data/recipes.json'
import { AISLES, FILTERS, STAPLES, STORES } from '../data/options.js'
import { averageMacros, macrosOf } from './nutrition.js'
import {
  buildCart,
  cartCost,
  createMarket,
  filterRecipes,
  findCheapest,
  generatePlan,
  portionCost,
  recipeById,
  replaceMeal,
  summarize,
  toMeals,
} from './planner.js'

// Générateur pseudo-aléatoire à graine, pour des tests reproductibles.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const allIds = recipes.map((r) => r.id)
const market = (storeId, extra = {}) => createMarket({ storeId, ...extra })
const lidl = market('lidl')
const cost = (ids, m = lidl, people = 1) => cartCost(toMeals(ids, people), m)
const cart = (ids, m = lidl, people = 1) => buildCart(toMeals(ids, people), m)
const line = (items, id) => items.find((i) => i.ingredient.id === id)
const idsOf = (plan) => plan.meals.map((m) => m.recipeId)

const filterSets = [[], ...FILTERS.map((f) => [f.id]), ['vegetarien', 'rapide'], ['proteine', 'vegetarien', 'rapide']]

describe('données', () => {
  it('a des identifiants uniques et des ingrédients complets', () => {
    expect(new Set(ingredients.map((i) => i.id)).size).toBe(ingredients.length)
    expect(new Set(allIds).size).toBe(recipes.length)
    for (const i of ingredients) {
      expect(AISLES, i.id).toContain(i.aisle)
      expect(i.pack.size, i.id).toBeGreaterThan(0)
      for (const s of STORES) expect(i.prices[s.id], `${i.id} ${s.id}`).toBeGreaterThan(0)
    }
  })

  it('ne référence que des ingrédients et des filtres existants', () => {
    const known = new Set(ingredients.map((i) => i.id))
    const tags = FILTERS.map((f) => f.id)
    for (const r of recipes) {
      expect(new Set(r.ingredients.map((i) => i.id)).size, r.id).toBe(r.ingredients.length)
      for (const { id, qty } of r.ingredients) {
        expect(known.has(id), `${r.id} → ${id}`).toBe(true)
        expect(qty).toBeGreaterThan(0)
      }
      for (const t of r.tags) expect(tags).toContain(t)
    }
    for (const id of STAPLES) expect(known.has(id), id).toBe(true)
  })

  it('utilise chaque ingrédient dans au moins une recette', () => {
    const used = new Set(recipes.flatMap((r) => r.ingredients.map((i) => i.id)))
    expect(ingredients.filter((i) => !used.has(i.id)).map((i) => i.id)).toEqual([])
  })

  it('étiquette « rapide » exactement les recettes de moins de 20 min', () => {
    for (const r of recipes) expect(r.tags.includes('rapide'), r.id).toBe(r.time < 20)
  })

  it('étiquette « proteine » exactement les recettes à 30 g de protéines ou plus', () => {
    for (const r of recipes) expect(r.tags.includes('proteine'), r.id).toBe(macrosOf(r.id).protein >= 30)
  })

  it('ne met ni viande ni poisson dans les recettes végétariennes', () => {
    const meat = ['lardons', 'jambon', 'poulet', 'boeuf_hache', 'chipolatas', 'thon', 'colin', 'saumon', 'parmesan']
    for (const r of filterRecipes(['vegetarien'])) {
      expect(r.ingredients.filter((i) => meat.includes(i.id)), r.id).toEqual([])
    }
  })

  it('classe les magasins : Lidl < Leclerc < Carrefour < Auchan', () => {
    const totals = STORES.map((s) => ingredients.reduce((sum, i) => sum + i.prices[s.id], 0))
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
  })

  it('donne des calories cohérentes avec les macros (4/4/9 kcal par gramme, fibres comprises)', () => {
    for (const { id, nutrition: n } of ingredients) {
      const computed = 4 * n.protein + 4 * n.carbs + 9 * n.fat
      // Les épices et le vinaigre s'écartent (fibres, acide), mais pèsent quelques grammes.
      if (['vinaigre', 'paprika', 'herbes'].includes(id)) continue
      expect(Math.abs(n.kcal - computed), id).toBeLessThanOrEqual(Math.max(8, n.kcal * 0.22))
    }
  })
})

describe('macros', () => {
  it('compte pour 100 g ou à l’unité selon l’ingrédient', () => {
    // 3 tranches de pain, 1 avocat, 2 œufs, 1 tomate, ¼ citron.
    const m = macrosOf('toast_avocat_oeuf')
    expect(m.kcal).toBeCloseTo(3 * 68 + 230 + 2 * 72 + 22 + 0.25 * 15)
    // 100 g de spaghetti, 70 g de lardons, 50 ml de crème, 1 œuf, 20 g de parmesan.
    expect(macrosOf('spaghetti_carbonara').protein).toBeCloseTo(12 + 0.7 * 16 + 0.5 * 2.4 + 6.3 + 0.2 * 35)
  })

  it('pondère la moyenne par les portions', () => {
    const a = macrosOf('shakshuka').protein
    const b = macrosOf('poulet_curry_coco').protein
    const average = averageMacros([
      { recipeId: 'shakshuka', portions: 1 },
      { recipeId: 'poulet_curry_coco', portions: 3 },
    ])
    expect(average.protein).toBeCloseTo((a + 3 * b) / 4)
  })
})

describe('panier', () => {
  it('mutualise les conditionnements entre recettes', () => {
    // 2 recettes à 100 g de spaghetti : un seul paquet de 500 g.
    const { items } = cart(['spaghetti_bolognaise', 'spaghetti_carbonara'])
    expect(line(items, 'spaghetti')).toMatchObject({ qty: 200, packs: 1, cost: 79 })
  })

  it('achète un conditionnement de plus quand le premier ne suffit pas', () => {
    // 3 + 2 + 2 œufs = 7 : deux boîtes de 6.
    const { items } = cart(['omelette_champignons', 'shakshuka', 'riz_saute_oeufs'])
    expect(line(items, 'oeuf')).toMatchObject({ qty: 7, packs: 2, cost: 330 })
  })

  it("n'achète pas un paquet de trop à cause des arrondis", () => {
    // 4 × 0,25 laitue = 1 laitue.
    expect(line(cart(Array(4).fill('croque_monsieur')).items, 'laitue').packs).toBe(1)
  })

  it('calcule le total, la moyenne et les économies de façon cohérente', () => {
    const ids = ['spaghetti_bolognaise', 'penne_thon_tomate', 'chili_sin_carne']
    const carrefour = market('carrefour')
    const s = summarize(toMeals(ids, 4), carrefour)
    expect(s.total).toBe(s.items.reduce((sum, i) => sum + i.cost, 0))
    expect(s.portions).toBe(12)
    expect(s.perPortion).toBe(Math.round(s.total / 12))
    expect(s.savings).toBe(ids.reduce((sum, id) => sum + cost([id], carrefour, 4), 0) - s.total)
    expect(s.savings).toBeGreaterThan(0)
  })

  it('suit les portions de chaque recette avant d’arrondir aux paquets', () => {
    // 100 g par portion : 1 + 3 portions = 400 g (un paquet) ; 1 + 5 = 600 g (deux paquets).
    const spaghetti = (portions) =>
      line(
        buildCart(
          [
            { recipeId: 'spaghetti_bolognaise', portions: 1 },
            { recipeId: 'spaghetti_carbonara', portions },
          ],
          lidl,
        ).items,
        'spaghetti',
      )
    expect(spaghetti(3)).toMatchObject({ qty: 400, packs: 1 })
    expect(spaghetti(5)).toMatchObject({ qty: 600, packs: 2 })
  })

  it('donne un coût par portion inférieur au panier de la recette seule', () => {
    for (const r of recipes) {
      expect(portionCost(r, lidl), r.id).toBeGreaterThan(0)
      expect(portionCost(r, lidl), r.id).toBeLessThanOrEqual(cost([r.id]))
    }
  })
})

describe('stock et prix personnalisés', () => {
  it('sort du budget les ingrédients déjà à la maison, sans les perdre', () => {
    const ids = ['riz_saute_oeufs', 'chili_sin_carne']
    const m = market('lidl', { pantry: ['riz', 'oeuf', 'thon'] })
    const { items, stock, total } = cart(ids, m)
    expect(items.some((i) => ['riz', 'oeuf'].includes(i.ingredient.id))).toBe(false)
    // Le thon est en stock mais ne sert à aucune de ces recettes.
    expect(stock.map((s) => s.ingredient.id).sort()).toEqual(['oeuf', 'riz'])
    expect(line(stock, 'riz').qty).toBe(140)
    expect(total).toBe(cost(ids) - 175 - 165)
  })

  it('utilise le prix corrigé, seulement dans le magasin concerné', () => {
    const customPrices = { lidl: { spaghetti: 120 } }
    const ids = ['spaghetti_carbonara']
    expect(cost(ids, market('lidl', { customPrices }))).toBe(cost(ids) - 79 + 120)
    expect(cost(ids, market('carrefour', { customPrices }))).toBe(cost(ids, market('carrefour')))
  })

  it('en tient compte dans la génération et le minimum annoncé', () => {
    const pantry = ['riz', 'huile_tournesol', 'oignon', 'oeuf', 'pain_de_mie']
    const m = market('lidl', { pantry, customPrices: { lidl: { tomates_concassees: 400, thon: 10 } } })
    const { total } = findCheapest(allIds, 5, m, 2)
    expect(total).toBeLessThan(findCheapest(allIds, 5, lidl, 2).total)
    const request = { count: 5, people: 2, market: m, random: seeded(1) }
    const exact = generatePlan({ ...request, budget: total / 100 })
    expect(exact.status).toBe('ok')
    expect(cartCost(exact.meals, m)).toBeLessThanOrEqual(total)
    expect(generatePlan({ ...request, budget: (total - 1) / 100 })).toMatchObject({ status: 'over', minCost: total })
  })

  it('fonctionne même si tout est déjà en stock', () => {
    const m = market('lidl', { pantry: ingredients.map((i) => i.id) })
    for (const proteinFocus of [false, true]) {
      const plan = generatePlan({ budget: 5, count: 7, market: m, proteinFocus, random: seeded(2) })
      expect(plan.status).toBe('ok')
      expect(summarize(plan.meals, m)).toMatchObject({ total: 0, savings: 0, items: [] })
    }
  })
})

describe('findCheapest', () => {
  // Énumération naïve de toutes les combinaisons, sans élagage.
  function bruteForce(poolIds, count, m, repeats, people = 1) {
    let min = Infinity
    const go = (from, ids) => {
      if (ids.length === count) {
        min = Math.min(min, cost(ids, m, people))
        return
      }
      for (let r = from; r < poolIds.length; r++) {
        if (ids.filter((id) => id === poolIds[r]).length < repeats) go(r, [...ids, poolIds[r]])
      }
    }
    go(0, [])
    return min
  }

  it('trouve le vrai minimum, avec ou sans répétitions', () => {
    const trio = filterRecipes(['proteine', 'vegetarien', 'rapide']).map((r) => r.id)
    const markets = [
      ...STORES.map((s) => market(s.id)),
      market('lidl', { pantry: ['riz', 'huile_tournesol', 'oeuf'], customPrices: { lidl: { emmental: 250, tofu: 0 } } }),
    ]
    for (const m of markets) {
      for (const count of [1, 2, 3]) {
        expect(findCheapest(allIds, count, m).total).toBe(bruteForce(allIds, count, m, 1))
      }
      expect(findCheapest(allIds, 3, m, 4).total).toBe(bruteForce(allIds, 3, m, 1, 4))
      for (const count of [4, 7, 14]) {
        const repeats = Math.ceil(count / trio.length)
        const { recipeIds, total } = findCheapest(trio, count, m)
        expect(total).toBe(bruteForce(trio, count, m, repeats))
        expect(findCheapest(trio, count, m, 3).total).toBe(bruteForce(trio, count, m, repeats, 3))
        expect(cost(recipeIds, m)).toBe(total)
      }
    }
  })

  it('ne se laisse pas piéger par un minimum local (9 et 10 repas)', () => {
    for (const count of [9, 10]) {
      const { recipeIds, total } = findCheapest(allIds, count, lidl)
      expect(cost(recipeIds)).toBe(total)
      // Échanger deux recettes à la fois ne doit rien améliorer.
      const rest = allIds.filter((id) => !recipeIds.includes(id))
      let best = Infinity
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          const kept = recipeIds.filter((_, k) => k !== i && k !== j)
          for (let a = 0; a < rest.length; a++) {
            for (let b = a + 1; b < rest.length; b++) best = Math.min(best, cost([...kept, rest[a], rest[b]]))
          }
        }
      }
      expect(best).toBeGreaterThanOrEqual(total)
    }
  })
})

describe('generatePlan', () => {
  it('respecte strictement budget, nombre de repas et filtres', () => {
    let seed = 1
    const sizes = [[1, 5], [1, 15], [4, 15], [4, 25], [7, 15], [7, 30], [7, 60], [14, 50], [14, 70], [14, 100]]
    for (const { id: storeId } of STORES) {
      const m = market(storeId)
      for (const filters of filterSets) {
        for (const [count, budget] of sizes) {
          const proteinFocus = seed % 2 === 0
          const plan = generatePlan({ budget, count, filters, market: m, proteinFocus, random: seeded(seed++) })
          const total = cartCost(plan.meals, m)
          expect(plan.meals).toHaveLength(count)
          for (const id of idsOf(plan)) for (const f of filters) expect(recipeById.get(id).tags).toContain(f)
          if (plan.status === 'ok') {
            expect(total).toBeLessThanOrEqual(budget * 100)
          } else {
            expect(plan.status).toBe('over')
            expect(total).toBeGreaterThan(budget * 100)
            expect(total).toBe(plan.minCost)
          }
        }
      }
    }
  })

  it('respecte aussi le budget pour plusieurs personnes, remplacements compris', () => {
    const m = market('carrefour')
    for (const people of [2, 4, 10]) {
      for (const budget of [30, 90, 300]) {
        const random = seeded(people * budget)
        const plan = generatePlan({ budget, count: 5, people, market: m, random })
        const total = cartCost(plan.meals, m)
        expect(plan.meals.every((meal) => meal.portions === people)).toBe(true)
        if (plan.status === 'over') {
          expect(total).toBe(plan.minCost)
          expect(total).toBeGreaterThan(budget * 100)
          continue
        }
        expect(total).toBeLessThanOrEqual(budget * 100)
        const next = replaceMeal({ meals: plan.meals, index: 1, budget, market: m, random })
        expect(cartCost(next.meals, m)).toBeLessThanOrEqual(budget * 100)
      }
    }
  })

  it('trouve un plan pile au coût minimum, et bascule un centime en dessous', () => {
    for (const count of [1, 5, 10, 14]) {
      const min = findCheapest(allIds, count, lidl).total
      const request = { count, market: lidl, random: seeded(count) }
      expect(generatePlan({ ...request, budget: min / 100 }).status).toBe('ok')
      expect(generatePlan({ ...request, budget: (min - 1) / 100 })).toMatchObject({ status: 'over', minCost: min })
    }
  })

  it('ne répète une recette que si le filtre laisse trop peu de choix', () => {
    for (const proteinFocus of [false, true]) {
      const request = { budget: 150, count: 14, market: lidl, proteinFocus, random: seeded(3) }
      expect(new Set(idsOf(generatePlan(request))).size).toBe(14)

      const filters = ['proteine', 'vegetarien', 'rapide']
      expect(new Set(idsOf(generatePlan({ ...request, filters }))).size).toBe(filterRecipes(filters).length)
    }
  })

  it('varie les menus d’un tirage à l’autre', () => {
    for (const proteinFocus of [false, true]) {
      const menus = new Set(
        Array.from({ length: 10 }, (_, i) =>
          idsOf(generatePlan({ budget: 60, count: 5, market: lidl, proteinFocus, random: seeded(i) })).sort().join(),
        ),
      )
      expect(menus.size).toBeGreaterThan(5)
    }
  })

  it('donne nettement plus de protéines par euro quand elles sont prioritaires', () => {
    const proteinPerEuro = (proteinFocus) => {
      let protein = 0
      let cents = 0
      for (let seed = 0; seed < 30; seed++) {
        const { meals } = generatePlan({ budget: 45, count: 6, market: lidl, proteinFocus, random: seeded(seed) })
        protein += averageMacros(meals).protein * 6
        cents += cartCost(meals, lidl)
      }
      return protein / (cents / 100)
    }
    expect(proteinPerEuro(true)).toBeGreaterThan(proteinPerEuro(false) * 1.1)
  })

  it('se rapproche de l’objectif de protéines par portion', () => {
    const average = (proteinTarget) => {
      let sum = 0
      for (let seed = 0; seed < 30; seed++) {
        const request = { budget: 60, count: 6, market: lidl, proteinFocus: true, random: seeded(seed) }
        sum += averageMacros(generatePlan({ ...request, proteinTarget }).meals).protein
      }
      return sum / 30
    }
    expect(average(40)).toBeGreaterThan(average(0) + 1)
  })
})

describe('replaceMeal', () => {
  it('ne change que la recette demandée, garde ses portions et reste dans le budget', () => {
    const m = market('leclerc')
    for (let seed = 0; seed < 40; seed++) {
      const random = seeded(seed)
      const plan = generatePlan({ budget: 35, count: 6, market: m, random })
      const index = seed % 6
      const meals = plan.meals.map((meal, i) => (i === index ? { ...meal, portions: 2 } : meal))
      const next = replaceMeal({ meals, index, budget: 40, market: m, proteinFocus: seed % 2 === 0, random })
      if (next.status === 'none') {
        expect(next.meals).toBe(meals)
        continue
      }
      expect(next.status).toBe('ok')
      expect(next.meals[index].recipeId).not.toBe(meals[index].recipeId)
      expect(next.meals[index].portions).toBe(2)
      expect(next.meals.filter((_, i) => i !== index)).toEqual(meals.filter((_, i) => i !== index))
      expect(new Set(idsOf(next)).size).toBe(6)
      expect(cartCost(next.meals, m)).toBeLessThanOrEqual(4000)
    }
  })

  it('évite les recettes déjà écartées tant qu’il en reste d’autres', () => {
    const rejected = allIds.slice(0, -1)
    const next = replaceMeal({ meals: toMeals([allIds[0]], 1), index: 0, budget: 500, market: lidl, rejected })
    expect(idsOf(next)).toEqual([allIds.at(-1)])
  })

  it('ne dépasse jamais le nombre de répétitions prévu, même après beaucoup de remplacements', () => {
    for (const [filters, count] of [[['proteine', 'vegetarien', 'rapide'], 14], [['vegetarien', 'rapide'], 12]]) {
      const limit = Math.ceil(count / filterRecipes(filters).length)
      for (const budget of [5, 200]) {
        const random = seeded(count)
        const plan = generatePlan({ budget, count, filters, market: lidl, random })
        let { meals } = plan
        const rejected = []
        for (let i = 0; i < 60; i++) {
          const index = i % count
          rejected.push(meals[index].recipeId)
          meals = replaceMeal({ meals, index, budget, filters, rejected, market: lidl, random }).meals
          const ids = meals.map((m) => m.recipeId)
          expect(Math.max(...ids.map((id) => ids.filter((x) => x === id).length))).toBeLessThanOrEqual(limit)
          if (plan.status === 'over') expect(cartCost(meals, lidl)).toBeGreaterThanOrEqual(plan.minCost)
        }
      }
    }
  })

  it('signale quand toutes les recettes du filtre servent déjà', () => {
    const filters = ['proteine', 'vegetarien', 'rapide']
    const meals = toMeals(filterRecipes(filters).map((r) => r.id), 1)
    expect(replaceMeal({ meals, index: 0, budget: 500, filters, market: lidl })).toEqual({ status: 'exhausted', meals })
  })

  it('repart de la plus ancienne recette écartée quand toutes l’ont été', () => {
    const [current, ...rejected] = allIds
    const next = replaceMeal({ meals: toMeals([current], 1), index: 0, budget: 500, market: lidl, rejected })
    expect(idsOf(next)).toEqual([rejected[0]])
  })

  it('ne touche à rien si aucune alternative ne tient dans le budget', () => {
    const { recipeIds, total } = findCheapest(allIds, 1, lidl)
    const meals = toMeals(recipeIds, 1)
    const next = replaceMeal({ meals, index: 0, budget: total / 100, market: lidl })
    expect(allIds.filter((id) => id !== recipeIds[0] && cost([id]) <= total)).toEqual([])
    expect(next).toEqual({ status: 'none', meals })
  })

  it('propose l’alternative la moins chère si le plan dépassait déjà le budget', () => {
    const m = market('auchan')
    const plan = generatePlan({ budget: 5, count: 7, market: m })
    const next = replaceMeal({ meals: plan.meals, index: 2, budget: 5, market: m })
    const others = idsOf(plan).filter((_, i) => i !== 2)
    const options = allIds.filter((id) => !idsOf(plan).includes(id)).map((id) => cost([...others, id], m))
    expect(next.status).toBe('over')
    expect(cartCost(next.meals, m)).toBe(Math.min(...options))
  })
})
