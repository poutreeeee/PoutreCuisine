import { describe, expect, it } from 'vitest'
import ingredients from '../data/ingredients.json'
import recipes from '../data/recipes.json'
import { AISLES, FILTERS, STORES } from '../data/options.js'
import {
  buildCart,
  cartCost,
  filterRecipes,
  findCheapest,
  generatePlan,
  groupByAisle,
  portionCost,
  recipeById,
  replaceMeal,
  summarize,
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

const filterSets = [[], ...FILTERS.map((f) => [f.id]), ['vegetarien', 'rapide'], ['proteine', 'vegetarien', 'rapide']]

describe('données', () => {
  it('a des identifiants uniques et des ingrédients complets', () => {
    expect(new Set(ingredients.map((i) => i.id)).size).toBe(ingredients.length)
    expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length)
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
  })

  it('utilise chaque ingrédient dans au moins une recette', () => {
    const used = new Set(recipes.flatMap((r) => r.ingredients.map((i) => i.id)))
    expect(ingredients.filter((i) => !used.has(i.id)).map((i) => i.id)).toEqual([])
  })

  it('étiquette « rapide » exactement les recettes de moins de 20 min', () => {
    for (const r of recipes) expect(r.tags.includes('rapide'), r.id).toBe(r.time < 20)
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
})

describe('panier', () => {
  it('mutualise les conditionnements entre recettes', () => {
    // 2 recettes à 100 g de spaghetti : un seul paquet de 500 g.
    const { items } = buildCart(['spaghetti_bolognaise', 'spaghetti_carbonara'], 'lidl')
    expect(items.find((i) => i.ingredient.id === 'spaghetti')).toMatchObject({ qty: 200, packs: 1, cost: 79 })
  })

  it('achète un conditionnement de plus quand le premier ne suffit pas', () => {
    // 3 + 2 + 2 œufs = 7 : deux boîtes de 6.
    const { items } = buildCart(['omelette_champignons', 'shakshuka', 'riz_saute_oeufs'], 'lidl')
    expect(items.find((i) => i.ingredient.id === 'oeuf')).toMatchObject({ qty: 7, packs: 2, cost: 330 })
  })

  it("n'achète pas un paquet de trop à cause des arrondis", () => {
    // 4 × 0,25 laitue = 1 laitue.
    const { items } = buildCart(Array(4).fill('croque_monsieur'), 'lidl')
    expect(items.find((i) => i.ingredient.id === 'laitue').packs).toBe(1)
  })

  it('calcule le total, la moyenne et les économies de façon cohérente', () => {
    const ids = ['spaghetti_bolognaise', 'penne_thon_tomate', 'chili_sin_carne']
    const s = summarize(ids, 'carrefour')
    expect(s.total).toBe(s.items.reduce((sum, i) => sum + i.cost, 0))
    expect(s.perMeal).toBe(Math.round(s.total / 3))
    expect(s.savings).toBe(ids.reduce((sum, id) => sum + cartCost([id], 'carrefour'), 0) - s.total)
    expect(s.savings).toBeGreaterThan(0)
  })

  it('multiplie les quantités par le nombre de personnes avant d’arrondir aux paquets', () => {
    // 4 × 100 g = un paquet de 500 g ; 6 × 100 g = deux paquets.
    const spaghetti = (people) =>
      buildCart(['spaghetti_bolognaise'], 'lidl', people).items.find((i) => i.ingredient.id === 'spaghetti')
    expect(spaghetti(4)).toMatchObject({ qty: 400, packs: 1 })
    expect(spaghetti(6)).toMatchObject({ qty: 600, packs: 2 })

    const s = summarize(['spaghetti_bolognaise', 'chili_sin_carne'], 'lidl', 4)
    expect(s.total).toBe(cartCost(['spaghetti_bolognaise', 'chili_sin_carne'], 'lidl', 4))
    expect(s.perMeal).toBe(Math.round(s.total / 2))
    expect(s.perPortion).toBe(Math.round(s.total / 8))
  })

  it('garde tous les articles une fois groupés par rayon', () => {
    const { items } = buildCart(recipes.map((r) => r.id), 'auchan')
    expect(groupByAisle(items).flatMap((g) => g.items)).toHaveLength(ingredients.length)
  })

  it('donne un coût par portion inférieur au panier de la recette seule', () => {
    for (const r of recipes) {
      expect(portionCost(r, 'lidl'), r.id).toBeGreaterThan(0)
      expect(portionCost(r, 'lidl'), r.id).toBeLessThanOrEqual(cartCost([r.id], 'lidl'))
    }
  })
})

describe('findCheapest', () => {
  // Énumération naïve de toutes les combinaisons, sans élagage.
  function bruteForce(poolIds, meals, storeId, repeats, people = 1) {
    let min = Infinity
    const go = (from, ids) => {
      if (ids.length === meals) {
        min = Math.min(min, cartCost(ids, storeId, people))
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
    const all = recipes.map((r) => r.id)
    const trio = filterRecipes(['proteine', 'vegetarien', 'rapide']).map((r) => r.id)
    for (const { id: storeId } of STORES) {
      for (const meals of [1, 2, 3]) {
        expect(findCheapest(all, meals, storeId).total).toBe(bruteForce(all, meals, storeId, 1))
        expect(findCheapest(all, meals, storeId, 4).total).toBe(bruteForce(all, meals, storeId, 1, 4))
      }
      for (const meals of [4, 7, 14]) {
        const repeats = Math.ceil(meals / trio.length)
        const { recipeIds, total } = findCheapest(trio, meals, storeId)
        expect(total).toBe(bruteForce(trio, meals, storeId, repeats))
        expect(findCheapest(trio, meals, storeId, 3).total).toBe(bruteForce(trio, meals, storeId, repeats, 3))
        expect(cartCost(recipeIds, storeId)).toBe(total)
      }
    }
  })

  it('ne se laisse pas piéger par un minimum local (9 et 10 repas)', () => {
    const all = recipes.map((r) => r.id)
    for (const meals of [9, 10]) {
      const { recipeIds, total } = findCheapest(all, meals, 'lidl')
      expect(cartCost(recipeIds, 'lidl')).toBe(total)
      // Échanger deux recettes à la fois ne doit rien améliorer.
      const rest = all.filter((id) => !recipeIds.includes(id))
      for (let i = 0; i < meals; i++) {
        for (let j = i + 1; j < meals; j++) {
          const kept = recipeIds.filter((_, k) => k !== i && k !== j)
          for (let a = 0; a < rest.length; a++) {
            for (let b = a + 1; b < rest.length; b++) {
              expect(cartCost([...kept, rest[a], rest[b]], 'lidl')).toBeGreaterThanOrEqual(total)
            }
          }
        }
      }
    }
  })
})

describe('generatePlan', () => {
  it('respecte strictement budget, nombre de repas et filtres', () => {
    let seed = 1
    for (const { id: storeId } of STORES) {
      for (const filters of filterSets) {
        for (const [meals, budget] of [[1, 5], [1, 15], [4, 15], [4, 25], [7, 15], [7, 30], [7, 60], [14, 50], [14, 70], [14, 100]]) {
            const plan = generatePlan({ budget, storeId, meals, filters, random: seeded(seed++) })
            const total = cartCost(plan.recipeIds, storeId)
            expect(plan.recipeIds).toHaveLength(meals)
            for (const id of plan.recipeIds) {
              for (const f of filters) expect(recipeById.get(id).tags).toContain(f)
            }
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
    for (const people of [2, 4, 10]) {
      for (const budget of [30, 90, 300]) {
        const random = seeded(people * budget)
        const request = { budget, storeId: 'carrefour', people, filters: [] }
        const plan = generatePlan({ ...request, meals: 5, random })
        const total = cartCost(plan.recipeIds, 'carrefour', people)
        if (plan.status === 'over') {
          expect(total).toBe(plan.minCost)
          expect(total).toBeGreaterThan(budget * 100)
          continue
        }
        expect(total).toBeLessThanOrEqual(budget * 100)
        const next = replaceMeal({ ...request, recipeIds: plan.recipeIds, index: 1, random })
        expect(cartCost(next.recipeIds, 'carrefour', people)).toBeLessThanOrEqual(budget * 100)
      }
    }
  })

  it('trouve un plan pile au coût minimum, et bascule un centime en dessous', () => {
    const poolIds = recipes.map((r) => r.id)
    for (const meals of [1, 5, 10, 14]) {
      const min = findCheapest(poolIds, meals, 'lidl').total
      const request = { storeId: 'lidl', meals, random: seeded(meals) }
      expect(generatePlan({ ...request, budget: min / 100 }).status).toBe('ok')
      expect(generatePlan({ ...request, budget: (min - 1) / 100 })).toMatchObject({ status: 'over', minCost: min })
    }
  })

  it('ne répète une recette que si le filtre laisse trop peu de choix', () => {
    const all = generatePlan({ budget: 150, storeId: 'lidl', meals: 14, random: seeded(3) })
    expect(new Set(all.recipeIds).size).toBe(14)

    const filters = ['proteine', 'vegetarien', 'rapide']
    const pool = filterRecipes(filters).length
    const few = generatePlan({ budget: 150, storeId: 'lidl', meals: 14, filters, random: seeded(3) })
    expect(new Set(few.recipeIds).size).toBe(pool)
  })

  it('varie les menus d’un tirage à l’autre', () => {
    const menus = new Set(
      Array.from({ length: 10 }, (_, i) =>
        generatePlan({ budget: 60, storeId: 'lidl', meals: 5, random: seeded(i) }).recipeIds.sort().join(),
      ),
    )
    expect(menus.size).toBeGreaterThan(5)
  })
})

describe('replaceMeal', () => {
  it('ne change que la recette demandée et reste dans le budget', () => {
    for (let seed = 0; seed < 40; seed++) {
      const random = seeded(seed)
      const request = { budget: 35, storeId: 'leclerc', filters: [] }
      const plan = generatePlan({ ...request, meals: 6, random })
      const index = seed % 6
      const next = replaceMeal({ ...request, recipeIds: plan.recipeIds, index, random })
      if (next.status === 'none') {
        expect(next.recipeIds).toEqual(plan.recipeIds)
        continue
      }
      expect(next.status).toBe('ok')
      expect(next.recipeIds[index]).not.toBe(plan.recipeIds[index])
      expect(next.recipeIds.toSpliced(index, 1)).toEqual(plan.recipeIds.toSpliced(index, 1))
      expect(new Set(next.recipeIds).size).toBe(6)
      expect(cartCost(next.recipeIds, 'leclerc')).toBeLessThanOrEqual(3500)
    }
  })

  it('évite les recettes déjà écartées tant qu’il en reste d’autres', () => {
    const pool = recipes.map((r) => r.id)
    const next = replaceMeal({
      recipeIds: [pool[0]],
      index: 0,
      budget: 500,
      storeId: 'lidl',
      rejected: pool.slice(0, -1),
    })
    expect(next.recipeIds).toEqual([pool.at(-1)])
  })

  it('ne dépasse jamais le nombre de répétitions prévu, même après beaucoup de remplacements', () => {
    for (const [filters, meals] of [[['proteine', 'vegetarien', 'rapide'], 14], [['vegetarien', 'rapide'], 12]]) {
      const limit = Math.ceil(meals / filterRecipes(filters).length)
      for (const budget of [5, 200]) {
        const random = seeded(meals)
        const request = { budget, storeId: 'lidl', filters }
        const plan = generatePlan({ ...request, meals, random })
        let { recipeIds } = plan
        const rejected = []
        for (let i = 0; i < 60; i++) {
          const index = i % meals
          rejected.push(recipeIds[index])
          recipeIds = replaceMeal({ ...request, recipeIds, index, rejected, random }).recipeIds
          const most = Math.max(...recipeIds.map((id) => recipeIds.filter((x) => x === id).length))
          expect(most).toBeLessThanOrEqual(limit)
          if (plan.status === 'over') expect(cartCost(recipeIds, 'lidl')).toBeGreaterThanOrEqual(plan.minCost)
        }
      }
    }
  })

  it('signale quand toutes les recettes du filtre servent déjà', () => {
    const filters = ['proteine', 'vegetarien', 'rapide']
    const recipeIds = filterRecipes(filters).map((r) => r.id)
    const next = replaceMeal({ recipeIds, index: 0, budget: 500, storeId: 'lidl', filters })
    expect(next).toEqual({ status: 'exhausted', recipeIds })
  })

  it('repart de la plus ancienne recette écartée quand toutes l’ont été', () => {
    const [current, ...rejected] = recipes.map((r) => r.id)
    const next = replaceMeal({ recipeIds: [current], index: 0, budget: 500, storeId: 'lidl', rejected })
    expect(next.recipeIds).toEqual([rejected[0]])
  })

  it('ne touche à rien si aucune alternative ne tient dans le budget', () => {
    const { recipeIds, total } = findCheapest(recipes.map((r) => r.id), 1, 'lidl')
    const next = replaceMeal({ recipeIds, index: 0, budget: total / 100, storeId: 'lidl' })
    const rivals = recipes.filter((r) => r.id !== recipeIds[0] && cartCost([r.id], 'lidl') <= total)
    expect(next.status).toBe(rivals.length > 0 ? 'ok' : 'none')
    if (next.status === 'none') expect(next.recipeIds).toEqual(recipeIds)
  })

  it('propose l’alternative la moins chère si le plan dépassait déjà le budget', () => {
    const plan = generatePlan({ budget: 5, storeId: 'auchan', meals: 7 })
    const next = replaceMeal({ recipeIds: plan.recipeIds, index: 2, budget: 5, storeId: 'auchan' })
    const others = plan.recipeIds.toSpliced(2, 1)
    const options = recipes
      .filter((r) => !plan.recipeIds.includes(r.id))
      .map((r) => cartCost([...others, r.id], 'auchan'))
    expect(next.status).toBe('over')
    expect(cartCost(next.recipeIds, 'auchan')).toBe(Math.min(...options))
  })
})
