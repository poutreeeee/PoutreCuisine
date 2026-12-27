import { describe, expect, it } from 'vitest'
import ingredients from '../data/ingredients.json'
import { AISLES, EQUIPMENT, FAMILIES, FILTERS, SLOTS, STAPLES, STORES } from '../data/options.js'
import { layerNames } from '../components/food.jsx'
import { createKitchen, expandAvoid, ingredientById, methodName, recipeOf, recipes, writeStep } from './catalog.js'
import { menuTarget } from './coach.js'
import { improvise, usable } from './improvise.js'
import { buildCart, cartCost, composeMenu, dayMacros, isCovered, replaceMeal, slotTargets, summarize } from './planner.js'
import { seeded } from './random.js'

const kitchenOf = (storeId, extra = {}) => createKitchen({ storeId, ...extra })
const lidl = kitchenOf('lidl')
const MAINS = ['dejeuner', 'diner']
const EVERYTHING = SLOTS.map((s) => s.id)

const meal = (recipeId, portions = 1, size = 1, protein = size) => ({ day: 0, slot: 'dejeuner', recipeId, portions, size, protein })
const plate = (recipeId, size, protein) => lidl.plateOf({ recipeId, size, protein })
const toMeals = (ids, portions = 1) => ids.map((id) => meal(id, portions))
const cost = (ids, kitchen = lidl, portions = 1) => cartCost(toMeals(ids, portions), kitchen)
const line = (items, id) => items.find((i) => i.ingredient.id === id)
const idsOf = (plan) => plan.meals.map((m) => m.recipeId)
const mostRepeated = (ids) => Math.max(...ids.map((id) => ids.filter((x) => x === id).length))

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

  it('ne référence que des ingrédients, appareils et dessins existants', () => {
    const known = new Set(ingredients.map((i) => i.id))
    for (const r of recipes) {
      for (const { id, qty } of r.lines) {
        expect(known.has(id), `${r.id} → ${id}`).toBe(true)
        expect(qty).toBeGreaterThan(0)
      }
      for (const id of r.optional) expect(r.lines.some((l) => l.id === id), `${r.id} → ${id}`).toBe(true)
      expect(r.methods.length, r.id).toBeGreaterThan(0)
      expect(new Set(r.methods.map((m) => m.key)).size, r.id).toBe(r.methods.length)
      for (const m of r.methods) {
        for (const id of m.with) expect(EQUIPMENT.some((e) => e.id === id), `${r.id} → ${id}`).toBe(true)
        expect(m.time, r.id).toBeGreaterThan(0)
        expect(m.steps.length, r.id).toBeGreaterThan(0)
      }
      for (const layer of r.plate) expect(layerNames, `${r.id} → ${layer}`).toContain(layer.split(':')[0])
    }
    for (const id of STAPLES) expect(known.has(id), id).toBe(true)
    for (const f of FAMILIES) expect(expandAvoid([f.id]).size, f.id).toBeGreaterThan(0)
  })

  it('utilise chaque ingrédient dans au moins une recette', () => {
    const used = new Set(recipes.flatMap((r) => r.lines.map((l) => l.id)))
    expect(ingredients.filter((i) => !used.has(i.id)).map((i) => i.id)).toEqual([])
  })

  it('n’annonce un appareil que si les étapes s’en servent', () => {
    const words = { four: /\bfour\b|cuire \d+ min|enfourn/i, airfryer: /airfryer/i, micro_ondes: /micro-ondes/i }
    for (const r of recipes) {
      for (const m of r.methods) {
        const text = m.steps.join(' ')
        for (const [id, pattern] of Object.entries(words)) {
          if (m.with.includes(id)) expect(text, `${r.id} ${m.key}`).toMatch(pattern)
        }
        for (const id of ['airfryer', 'micro_ondes']) {
          if (!m.with.includes(id)) expect(text, `${r.id} ${m.key}`).not.toMatch(words[id])
        }
        if (!m.with.includes('four')) expect(text, `${r.id} ${m.key}`).not.toMatch(/\bfour\b/i)
      }
    }
  })

  it('classe les magasins : Lidl < Leclerc < Carrefour < Auchan', () => {
    const totals = STORES.map((s) => ingredients.reduce((sum, i) => sum + i.prices[s.id], 0))
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
  })

  it('donne des calories cohérentes avec les macros (4/4/9 kcal par gramme, fibres comprises)', () => {
    for (const { id, nutrition: n } of ingredients) {
      // Les épices et le vinaigre s'écartent (fibres, acide), mais pèsent quelques grammes.
      if (['vinaigre', 'paprika', 'herbes'].includes(id)) continue
      const computed = 4 * n.protein + 4 * n.carbs + 9 * n.fat
      expect(Math.abs(n.kcal - computed), id).toBeLessThanOrEqual(Math.max(8, n.kcal * 0.22))
    }
  })
})

describe('cuisine', () => {
  it('calcule les macros pour 100 g ou à l’unité selon l’ingrédient', () => {
    // 3 tranches de pain, 1 avocat, 2 œufs, 1 tomate, ¼ citron.
    expect(plate('toast_avocat_oeuf').macros.kcal).toBeCloseTo(3 * 68 + 230 + 2 * 72 + 22 + 0.25 * 15)
    // 100 g de spaghetti, 70 g de lardons, 50 ml de crème, 1 œuf, 20 g de parmesan.
    expect(plate('spaghetti_carbonara').macros.protein).toBeCloseTo(12 + 0.7 * 16 + 0.5 * 2.4 + 6.3 + 0.2 * 35)
  })

  it('agrandit une assiette sans couper les œufs ni les tranches', () => {
    const { lines } = plate('riz_cantonais', 1.25)
    const qty = (id) => lines.find((l) => l.id === id).qty
    expect([qty('riz'), qty('oeuf'), qty('jambon'), qty('sauce_soja')]).toEqual([100, 3, 3, 13])
    for (const { id } of recipes) {
      for (const [size, protein] of [[0.5, 0.5], [0.5, 3], [1.5, 0.75], [2.5, 2.5]]) {
        for (const l of plate(id, size, protein).lines) {
          expect(l.qty, `${id} ${l.id}`).toBeGreaterThan(0)
          if (['oeuf', 'jambon', 'pain_de_mie', 'tortillas', 'galettes_riz'].includes(l.id)) expect(l.qty % 1, `${id} ${l.id}`).toBe(0)
        }
      }
    }
  })

  it('règle à part la source de protéines et l’accompagnement, sans réduire les légumes', () => {
    const qty = (lines, id) => lines.find((l) => l.id === id).qty
    const more = plate('poulet_paprika_riz', 0.6, 1.5).lines
    expect([qty(more, 'poulet'), qty(more, 'riz'), qty(more, 'haricots_verts')]).toEqual([225, 40, 200])
    // Jamais une assiette absurde, même poussée au maximum.
    for (const { id } of recipes) {
      for (const l of plate(id, 2.5, 2.5).lines) {
        const { family } = ingredientById.get(l.id)
        if (['viande', 'porc'].includes(family) && l.id !== 'chipolatas') expect(l.qty, `${id} ${l.id}`).toBeLessThanOrEqual(270)
        if (l.id === 'oeuf') expect(l.qty, id).toBeLessThanOrEqual(5)
      }
    }
  })

  it('sert une assiette à 40 g de protéines quand il en faut 40 g', () => {
    const wanted = { kcal: 700, protein: 40 }
    const off = lidl.pool('repas').filter((id) => {
      const { macros } = lidl.plateOf({ recipeId: id, ...lidl.fit(id, wanted) })
      return Math.abs(macros.protein - 40) > 4 || Math.abs(macros.kcal - 700) > 70
    })
    // Quelques plats végétariens n'y arrivent pas : le planificateur les évite.
    expect(off.length / lidl.pool('repas').length, off.join()).toBeLessThan(0.2)
    const { macros } = lidl.plateOf({ recipeId: 'poulet_paprika_riz', ...lidl.fit('poulet_paprika_riz', wanted) })
    expect(Math.abs(macros.protein - 40)).toBeLessThanOrEqual(2)
  })

  it('avance de 5 g de protéines ou de 50 kcal à la fois, et s’arrête aux limites', () => {
    let current = meal('poulet_paprika_riz')
    const before = lidl.plateOf(current).macros
    current = { ...current, ...lidl.step(current, 'protein', 1) }
    const after = lidl.plateOf(current).macros
    expect(after.protein - before.protein).toBeGreaterThan(0)
    expect(after.protein - before.protein).toBeLessThan(8)
    for (const { id } of recipes) {
      for (const key of ['protein', 'kcal']) {
        for (const way of [1, -1]) {
          let m = meal(id)
          let last = lidl.plateOf(m).macros[key]
          let turns = 0
          for (let next = lidl.step(m, key, way); next; next = lidl.step(m, key, way)) {
            m = { ...m, ...next }
            const value = lidl.plateOf(m).macros[key]
            expect(way * (value - last), `${id} ${key}`).toBeGreaterThan(0)
            last = value
            expect(++turns, `${id} ${key}`).toBeLessThan(60)
          }
        }
      }
    }
  })

  it('ajoute une assiette ordinaire par convive à celle de l’utilisateur', () => {
    const lines = lidl.linesOf(meal('riz_cantonais', 3, 1.5))
    expect(lines.find((l) => l.id === 'riz').qty).toBe(120 + 2 * 80)
  })

  it('ne propose que des recettes faisables avec les appareils choisis', () => {
    for (const equipment of [[], ['micro_ondes'], ['airfryer'], ['plaques'], ['airfryer', 'micro_ondes']]) {
      const kitchen = kitchenOf('lidl', { equipment })
      const pool = ['repas', 'petit_dejeuner', 'collation'].flatMap((kind) => kitchen.pool(kind))
      for (const id of pool) {
        for (const m of kitchen.methodsOf(id)) expect(m.with.every((e) => equipment.includes(e)), id).toBe(true)
      }
      // Même sans rien pour cuire, il reste de quoi manger à chaque repas.
      for (const { kind } of SLOTS) expect(kitchen.pool(kind).length, `${equipment} ${kind}`).toBeGreaterThanOrEqual(3)
    }
    expect(kitchenOf('lidl', { equipment: ['plaques'] }).pool('repas')).not.toContain('hachis_parmentier')
  })

  it('range les façons de cuisiner de la plus rapide à la plus longue', () => {
    expect(lidl.methodsOf('patate_douce_farcie').map(methodName)).toEqual(['Au micro-ondes', "À l'airfryer", 'Au four'])
    expect(methodName(lidl.methodsOf('wraps_thon')[0])).toBe('Sans cuisson')
  })

  it('écarte ce que l’on n’aime pas, ou le retire quand c’est facultatif', () => {
    const kitchen = kitchenOf('lidl', { avoid: ['oignon', 'champignons', 'famille:poisson'] })
    const pool = kitchen.pool('repas')
    const banned = expandAvoid(['oignon', 'champignons', 'famille:poisson'])
    for (const id of pool) {
      for (const l of kitchen.plateOf({ recipeId: id }).lines) expect(banned.has(l.id), `${id} ${l.id}`).toBe(false)
    }
    expect(pool).toContain('spaghetti_bolognaise')
    expect(kitchen.withoutOf('spaghetti_bolognaise')).toEqual(['oignon'])
    expect(kitchen.conflictsOf('spaghetti_bolognaise')).toEqual([])
    expect(pool).toContain('pizza_tortilla')
    expect(pool).not.toContain('omelette_champignons')
    expect(pool).not.toContain('salade_nicoise')
  })

  it('signale un aliment écarté après coup, sans le faire disparaître du plat', () => {
    const kitchen = kitchenOf('lidl', { avoid: ['poulet', 'oignon'] })
    expect(kitchen.conflictsOf('wraps_poulet')).toEqual(['poulet'])
    expect(kitchen.withoutOf('wraps_poulet')).not.toContain('poulet')
    expect(kitchen.plateOf({ recipeId: 'wraps_poulet' }).lines.map((l) => l.id)).toContain('poulet')
    expect(kitchen.isPossible('wraps_poulet')).toBe(false)
    expect(kitchen.pool('repas')).not.toContain('wraps_poulet')
  })

  it('écrit une étape avec ou sans ses ingrédients facultatifs', () => {
    const step = "Couper [la tomate|oignon=l'oignon|ail=l'ail]{citron:, puis arroser de citron}."
    expect(writeStep(step)).toBe("Couper la tomate, l'oignon et l'ail, puis arroser de citron.")
    expect(writeStep(step, new Set(['ail']))).toBe("Couper la tomate et l'oignon, puis arroser de citron.")
    expect(writeStep(step, new Set(['oignon', 'ail', 'citron']))).toBe('Couper la tomate.')
    expect(writeStep("Faire revenir [ail=l'ail], 3 min.", new Set(['ail']))).toBe('')
    expect(writeStep('{miel:Napper de miel.}', new Set(['miel']))).toBe('')
  })

  it('ne cite et ne dessine plus un ingrédient retiré, quelle que soit la recette', () => {
    // « huile d'olive » et « tomates concassées » ne sont pas l'ingrédient retiré.
    const words = { olives: /les olives/i, tomate: /\btomate\b/i, champignons: /champignon/i, herbes: /\bherbes\b/i }
    for (const r of recipes) {
      for (const m of r.methods) {
        expect(lidl.stepsOf(m).join(' '), r.id).not.toMatch(/[[\]{}|=]/)
        for (const [, id] of m.steps.join(' ').matchAll(/[{[|](\w+)[:=]/g)) expect(r.optional, r.id).toContain(id)
      }
      // Un plat « aux noix » n'existe pas sans noix.
      for (const id of r.optional) expect(r.name, r.id).not.toMatch(words[id] ?? new RegExp(`\\b${id}`, 'i'))
      const subsets = r.optional.reduce((sets, id) => [...sets, ...sets.map((s) => [...s, id])], [[]])
      for (const avoid of subsets) {
        const kitchen = kitchenOf('lidl', { avoid })
        const layers = kitchen.layersOf(r.id)
        expect(layers.length, r.id).toBeGreaterThan(0)
        for (const id of avoid) expect(layers.join(' '), `${r.id} sans ${id}`).not.toMatch(new RegExp(`\\b${id.replace(/s$/, '')}s?\\b(?!:)`))
        for (const method of r.methods) {
          const steps = kitchen.stepsOf(method)
          expect(steps.length, r.id).toBeGreaterThan(0)
          for (const step of steps) expect(step, r.id).toMatch(/^[A-ZÉ](?!.*  ).*[^\s,]\.$/)
          for (const id of avoid) {
            expect(steps.join(' '), `${r.id} sans ${id}`).not.toMatch(words[id] ?? new RegExp(`\\b${id}`, 'i'))
          }
        }
      }
    }
  })

  it('cite toujours les ingrédients obligatoires, même sans les facultatifs', () => {
    const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('œ', 'oe').toLowerCase()
    for (const r of recipes.filter((x) => x.optional.length > 0)) {
      const kitchen = kitchenOf('lidl', { avoid: r.optional })
      for (const method of r.methods) {
        const full = plain(lidl.stepsOf(method).join(' '))
        const short = plain(kitchen.stepsOf(method).join(' '))
        for (const { id } of kitchen.plateOf({ recipeId: r.id }).lines) {
          const stem = id.split('_')[0].slice(0, 5).replace(/s$/, '')
          if (full.includes(stem)) expect(short, `${r.id} : ${id}`).toContain(stem)
        }
      }
    }
  })

  it('garde les demi-fruits et demi-légumes', () => {
    for (const r of recipes) {
      for (const { id, qty } of r.lines) {
        if (id !== 'pomme' && id !== 'tomate' && id !== 'avocat') continue
        const half = plate(r.id, 0.5).lines.find((l) => l.id === id)
        // Un légume ne diminue pas avec l'assiette ; un fruit, si.
        expect(half.qty, `${r.id} ${id}`).toBeCloseTo(id === 'tomate' ? qty : Math.max(0.25, Math.round(qty * 2) / 4))
      }
    }
  })

  it('ne demande pas une boîte de plus à cause d’un arrondi', () => {
    for (const [id, size, boxes] of [
      ['penne_thon_tomate', 1, 1],
      ['penne_thon_tomate', 2, 2],
      ['wraps_thon', 2, 2],
    ]) {
      expect(line(buildCart([meal(id, 1, size)], lidl).items, 'thon').packs, `${id} ${size}`).toBe(boxes)
    }
  })

  it('respecte chaque filtre', () => {
    const meat = ingredients.filter((i) => ['porc', 'viande', 'poisson'].includes(i.family)).map((i) => i.id)
    for (const { kind } of SLOTS) {
      for (const id of lidl.pool(kind, ['vegetarien'])) {
        expect(recipeOf(id).lines.filter((l) => meat.includes(l.id)), id).toEqual([])
      }
      for (const id of lidl.pool(kind, ['rapide'])) expect(lidl.methodsOf(id)[0].time, id).toBeLessThan(20)
      for (const { id } of FILTERS) expect(lidl.pool(kind, [id]).length, `${kind} ${id}`).toBeGreaterThanOrEqual(3)
    }
    for (const id of lidl.pool('repas', ['proteine'])) expect(plate(id).macros.protein, id).toBeGreaterThanOrEqual(30)
  })
})

describe('panier', () => {
  it('mutualise les conditionnements entre recettes', () => {
    // 2 recettes à 100 g de spaghetti : un seul paquet de 500 g.
    const { items } = buildCart(toMeals(['spaghetti_bolognaise', 'spaghetti_carbonara']), lidl)
    expect(line(items, 'spaghetti')).toMatchObject({ qty: 200, packs: 1, cost: 79 })
  })

  it('achète un conditionnement de plus quand le premier ne suffit pas', () => {
    // 3 + 2 + 2 œufs = 7 : deux boîtes de 6.
    const { items } = buildCart(toMeals(['omelette_champignons', 'shakshuka', 'riz_saute_oeufs']), lidl)
    expect(line(items, 'oeuf')).toMatchObject({ qty: 7, packs: 2, cost: 330 })
  })

  it("n'achète pas un paquet de trop à cause des arrondis", () => {
    // 4 × 0,25 laitue = 1 laitue.
    expect(line(buildCart(toMeals(Array(4).fill('croque_monsieur')), lidl).items, 'laitue').packs).toBe(1)
  })

  it('donne un prix moyen qui tombe juste avec le prix affiché sur chaque carte', () => {
    const ids = ['spaghetti_bolognaise', 'penne_thon_tomate', 'chili_sin_carne']
    const cards = ids.map((id) => plate(id).cents)
    for (const portions of [1, 4]) {
      const s = summarize(toMeals(ids, portions), lidl)
      expect(s.perPlate).toBe(Math.round((cards[0] + cards[1] + cards[2]) / 3))
      expect(s.leftovers).toBe(s.total - portions * (cards[0] + cards[1] + cards[2]))
      expect(s.total).toBe(s.items.reduce((sum, i) => sum + i.cost, 0))
      expect(s.savings).toBe(ids.reduce((sum, id) => sum + cost([id], lidl, portions), 0) - s.total)
    }
  })

  it('sort du budget les ingrédients déjà à la maison, sans les perdre', () => {
    const ids = ['riz_saute_oeufs', 'chili_sin_carne']
    const kitchen = kitchenOf('lidl', { pantry: ['riz', 'oeuf', 'thon'] })
    const { items, stock, total } = buildCart(toMeals(ids), kitchen)
    expect(items.some((i) => ['riz', 'oeuf'].includes(i.ingredient.id))).toBe(false)
    // Le thon est en stock mais ne sert à aucune de ces recettes.
    expect(stock.map((s) => s.ingredient.id).sort()).toEqual(['oeuf', 'riz'])
    expect(line(stock, 'riz').qty).toBe(140)
    expect(total).toBe(cost(ids) - 175 - 165)
  })

  it('utilise le prix corrigé, seulement dans le magasin concerné', () => {
    const customPrices = { lidl: { spaghetti: 120 } }
    const ids = ['spaghetti_carbonara']
    expect(cost(ids, kitchenOf('lidl', { customPrices }))).toBe(cost(ids) - 79 + 120)
    expect(cost(ids, kitchenOf('carrefour', { customPrices }))).toBe(cost(ids, kitchenOf('carrefour')))
  })
})

describe('composeMenu', () => {
  it('remplit chaque repas de chaque jour, dans le budget et les filtres', () => {
    let seed = 1
    for (const { id: storeId } of STORES) {
      const kitchen = kitchenOf(storeId)
      for (const filters of [[], ['vegetarien'], ['rapide'], ['proteine'], ['vegetarien', 'rapide']]) {
        for (const [days, slots, people, budget] of [[1, ['diner'], 1, 12], [3, MAINS, 2, 45], [7, MAINS, 1, 20], [7, EVERYTHING, 2, 110]]) {
          const request = { days, slots, people, budget: budget * 100, kitchen, filters }
          const plan = composeMenu({ ...request, random: seeded(seed++) })
          expect(plan.meals.map((m) => `${m.day} ${m.slot}`)).toEqual(
            Array.from({ length: days }, (_, day) => SLOTS.filter((s) => slots.includes(s.id)).map((s) => `${day} ${s.id}`)).flat(),
          )
          for (const m of plan.meals) {
            const { kind } = SLOTS.find((s) => s.id === m.slot)
            expect(kitchen.pool(kind, filters)).toContain(m.recipeId)
            expect([m.portions, m.size, m.protein]).toEqual([people, 1, 1])
          }
          const total = cartCost(plan.meals, kitchen)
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

  it('trouve le vrai minimum quand on peut le vérifier', () => {
    const pool = lidl.pool('repas')
    const cheapest = (people) => {
      let min = Infinity
      for (let a = 0; a < pool.length; a++) {
        for (let b = a; b < pool.length; b++) min = Math.min(min, cost([pool[a], pool[b]], lidl, people))
      }
      return min
    }
    for (const people of [1, 4]) {
      const request = { days: 2, slots: ['diner'], people, kitchen: lidl, random: seeded(5) }
      expect(composeMenu({ ...request, budget: 1 }).minCost).toBeLessThanOrEqual(cheapest(people) + 60)
      expect(composeMenu({ ...request, budget: cheapest(people) + 60 }).status).toBe('ok')
    }
  })

  it('annonce un minimum stable d’un essai à l’autre', () => {
    const costs = Array.from({ length: 5 }, (_, i) =>
      composeMenu({ days: 7, slots: MAINS, budget: 500, kitchen: lidl, random: seeded(i) }).minCost,
    )
    expect(Math.max(...costs) / Math.min(...costs)).toBeLessThan(1.06)
  })

  it('évite de resservir un plat quand le budget le permet', () => {
    const plan = composeMenu({ days: 7, slots: MAINS, people: 2, budget: 12000, kitchen: lidl, random: seeded(3) })
    expect(mostRepeated(idsOf(plan))).toBe(1)
    const tight = composeMenu({ days: 7, slots: MAINS, budget: 500, kitchen: lidl, random: seeded(3) })
    expect(mostRepeated(idsOf(tight))).toBeLessThanOrEqual(2)
  })

  it('varie les menus d’un tirage à l’autre', () => {
    const menus = new Set(
      Array.from({ length: 10 }, (_, i) =>
        idsOf(composeMenu({ days: 5, slots: ['diner'], budget: 6000, kitchen: lidl, random: seeded(i) })).sort().join(),
      ),
    )
    expect(menus.size).toBeGreaterThan(5)
  })

  it('fonctionne même si tout est déjà en stock', () => {
    const kitchen = kitchenOf('lidl', { pantry: ingredients.map((i) => i.id) })
    const plan = composeMenu({ days: 7, slots: EVERYTHING, budget: 500, kitchen, random: seeded(2) })
    expect(plan.status).toBe('ok')
    expect(summarize(plan.meals, kitchen)).toMatchObject({ total: 0, savings: 0, perPlate: 0, items: [] })
  })

  it('dit quel repas n’a plus aucune recette', () => {
    const kitchen = kitchenOf('lidl', { equipment: [], avoid: FAMILIES.map((f) => f.id).concat('pain_de_mie', 'pomme', 'pois_chiches') })
    expect(composeMenu({ days: 1, slots: MAINS, budget: 5000, kitchen })).toMatchObject({ status: 'empty', missing: 'dejeuner' })
  })
})

describe('menu du coach', () => {
  const needs = { kcal: 2030, protein: 135, carbs: 220, fat: 68 }

  it('couvre les besoins de chaque jour dans le budget', () => {
    for (const [slots, budget, wanted] of [
      [EVERYTHING, 7500, needs],
      [MAINS, 6500, needs],
      [EVERYTHING, 8000, { kcal: 3040, protein: 125 }],
      [EVERYTHING, 7500, { kcal: 1400, protein: 90 }],
    ]) {
      const target = menuTarget({ carbs: 0, fat: 0, ...wanted }, slots)
      for (let seed = 0; seed < 4; seed++) {
        const plan = composeMenu({ days: 7, slots, budget, kitchen: lidl, needs: wanted, random: seeded(seed) })
        expect(plan.status).toBe('ok')
        expect(cartCost(plan.meals, lidl)).toBeLessThanOrEqual(budget)
        for (let day = 0; day < 7; day++) expect(isCovered(dayMacros(plan.meals, day, lidl), target), `${slots} ${day}`).toBe(true)
      }
    }
  })

  it('annonce le prix d’un menu qui tient les besoins si le budget est trop bas', () => {
    const plan = composeMenu({ days: 5, slots: EVERYTHING, budget: 1000, kitchen: lidl, needs, random: seeded(1) })
    expect(plan.status).toBe('over')
    expect(plan.minCost).toBe(cartCost(plan.meals, lidl))
    const target = menuTarget(needs, EVERYTHING)
    for (let day = 0; day < 5; day++) expect(isCovered(dayMacros(plan.meals, day, lidl), target)).toBe(true)
  })

  it('ne règle que l’assiette de l’utilisateur', () => {
    const plan = composeMenu({ days: 3, slots: MAINS, people: 3, budget: 9000, kitchen: lidl, needs, random: seeded(4) })
    expect(plan.meals.every((m) => m.portions === 3)).toBe(true)
    expect(plan.meals.some((m) => m.size !== 1)).toBe(true)
  })

  it('règle chaque assiette sur la part de son repas, pas seulement la journée', () => {
    const targets = slotTargets(needs, EVERYTHING)
    const gaps = [1, 2, 3].flatMap((seed) =>
      composeMenu({ days: 7, slots: EVERYTHING, budget: 9000, kitchen: lidl, needs, random: seeded(seed) }).meals.map((m) => {
        const { kcal, protein } = lidl.plateOf(m).macros
        return { ...m, kcal: Math.abs(kcal / targets[m.slot].kcal - 1), protein: 1 - protein / targets[m.slot].protein }
      }),
    )
    const mains = gaps.filter((g) => MAINS.includes(g.slot))
    expect(mains.filter((g) => g.kcal < 0.2 && g.protein < 0.2).length / mains.length).toBeGreaterThan(0.85)
  })
})

describe('plats improvisés', () => {
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('œ', 'oe').toLowerCase()
  const names = { tomates_concassees: 'tomate', boeuf_hache: 'boeuf', potiron: 'butternut', legumes_wok: 'legumes', chou_fleur: 'chou-fleur', haricots_rouges: 'haricots rouges', pomme_de_terre: 'terre' }
  const random = seeded(12)
  const stocks = [usable, ...Array.from({ length: 200 }, () => usable.filter(() => random() < 0.3))]
  const dishes = [...new Set(stocks.flatMap((stock, turn) => improvise(stock, { turn, perModel: 5 })))]

  it('ne se sert que de ce qu’on a', () => {
    expect(improvise([])).toEqual([])
    expect(improvise(['riz', 'poulet', 'huile_olive'])).toEqual([])
    expect(improvise(['riz', 'poulet', 'huile_olive', 'courgette'])).toEqual(['maison:poelee:riz+poulet+courgette+huile_olive'])
    for (const [turn, stock] of stocks.entries()) {
      for (const id of improvise(stock, { turn })) {
        for (const l of recipeOf(id).lines) expect(stock, id).toContain(l.id)
      }
    }
    for (const id of usable) expect(ingredientById.has(id), id).toBe(true)
  })

  it('écrit de vraies recettes, complètes et retrouvables par leur identifiant', () => {
    expect(dishes.length).toBeGreaterThan(300)
    for (const id of dishes) {
      const r = recipeOf(id)
      expect(r.id).toBe(id)
      expect(r.name.length, r.name).toBeLessThan(75)
      expect(new Set(r.lines.map((l) => l.id)).size, id).toBe(r.lines.length)
      for (const layer of r.plate) expect(layerNames, `${id} → ${layer}`).toContain(layer.split(':')[0])
      const { kcal } = plate(id).macros
      expect(kcal, r.name).toBeGreaterThan(180)
      expect(kcal, r.name).toBeLessThan(1000)
      const [method] = r.methods
      for (const step of method.steps) expect(step, id).toMatch(/^[A-ZÉÀ](?!.*(  |undefined|null|%|\[)).*[^\s,.]\.$/)
      const text = plain(method.steps.join(' '))
      for (const l of r.lines) {
        const word = names[l.id] ?? l.id.replaceAll('_', ' ').replace(/^(huile|flocons|pain|lentilles|sauce).*/, '$1').slice(0, 9).replace(/s$/, '')
        expect(text, `${id} : ${l.id}`).toContain(word)
      }
    }
  })

  it('refuse un identifiant inconnu ou bricolé', () => {
    for (const id of ['maison', 'maison:poelee', 'maison:poelee:riz', 'maison:constructor:riz', 'maison:poelee:poulet+riz+courgette+huile_olive', 'maison:poelee:riz+riz+poulet+courgette+huile_olive', 'inconnue', null]) {
      expect(recipeOf(id), id).toBeUndefined()
    }
  })

  it('se règle et s’achète comme les autres plats', () => {
    const id = 'maison:poelee:riz+poulet+courgette+huile_olive'
    const { macros } = lidl.plateOf({ recipeId: id, ...lidl.fit(id, { kcal: 700, protein: 45 }) })
    expect(Math.abs(macros.protein - 45)).toBeLessThanOrEqual(3)
    expect(buildCart([meal(id, 2)], lidl).items).toHaveLength(4)
    const kitchen = kitchenOf('lidl', { pantry: ['riz', 'poulet', 'huile_olive'] })
    expect(kitchen.missingOf(id)).toEqual(['courgette'])
  })

  it('passe devant ce qui attend au frigo quand on compose un menu', () => {
    const pantry = ['courgette', 'feta', 'oeuf', 'tomate']
    const uses = (kitchen) =>
      [1, 2, 3, 4].reduce((sum, seed) => {
        const { meals } = composeMenu({ days: 5, slots: MAINS, budget: 8000, kitchen, random: seeded(seed) })
        return sum + meals.flatMap((m) => recipeOf(m.recipeId).lines).filter((l) => pantry.includes(l.id)).length
      }, 0)
    expect(uses(kitchenOf('lidl', { pantry }))).toBeGreaterThan(uses(lidl) * 1.3)
  })
})

describe('replaceMeal', () => {
  it('ne change que le repas demandé et reste dans le budget', () => {
    const kitchen = kitchenOf('leclerc')
    for (let seed = 0; seed < 30; seed++) {
      const random = seeded(seed)
      const { meals } = composeMenu({ days: 4, slots: EVERYTHING, budget: 5500, kitchen, random })
      const index = seed % meals.length
      const next = replaceMeal({ meals, index, budget: 5800, kitchen, slots: EVERYTHING, random })
      if (next.status === 'none') {
        expect(next.meals).toBe(meals)
        continue
      }
      expect(next.status).toBe('ok')
      expect(next.meals[index].recipeId).not.toBe(meals[index].recipeId)
      expect(next.meals[index]).toMatchObject({ day: meals[index].day, slot: meals[index].slot, portions: 1 })
      expect(next.meals.filter((_, i) => i !== index)).toEqual(meals.filter((_, i) => i !== index))
      expect(cartCost(next.meals, kitchen)).toBeLessThanOrEqual(5800)
    }
  })

  it('garde la journée proche des besoins du coach', () => {
    const needs = { kcal: 2200, protein: 110 }
    const target = menuTarget({ carbs: 0, fat: 0, ...needs }, EVERYTHING)
    const random = seeded(8)
    let { meals } = composeMenu({ days: 3, slots: EVERYTHING, budget: 20000, kitchen: lidl, needs, random })
    for (let index = 0; index < meals.length; index++) {
      meals = replaceMeal({ meals, index, budget: 20000, kitchen: lidl, needs, slots: EVERYTHING, random }).meals
      const { kcal } = dayMacros(meals, meals[index].day, lidl)
      expect(Math.abs(kcal - target.kcal) / target.kcal).toBeLessThan(0.12)
    }
  })

  it('évite les recettes déjà écartées tant qu’il en reste d’autres', () => {
    const pool = lidl.pool('repas')
    const request = { meals: [meal(pool[0])], index: 0, budget: 50000, kitchen: lidl, slots: ['dejeuner'] }
    expect(idsOf(replaceMeal({ ...request, rejected: pool.slice(0, -1) }))).toEqual([pool.at(-1)])
    // Toutes écartées : la plus ancienne revient.
    expect(idsOf(replaceMeal({ ...request, rejected: pool.slice(1) }))).toEqual([pool[1]])
  })

  it('ne touche à rien si aucune alternative ne tient dans le budget', () => {
    const pool = lidl.pool('repas')
    const best = pool.reduce((a, b) => (cost([b]) < cost([a]) ? b : a))
    const meals = [meal(best)]
    expect(replaceMeal({ meals, index: 0, budget: cost([best]), kitchen: lidl, slots: ['dejeuner'] })).toEqual({ status: 'none', meals })
  })

  it('propose la moins chère si le plan dépassait déjà le budget', () => {
    const { meals } = composeMenu({ days: 7, slots: ['diner'], budget: 500, kitchen: lidl, random: seeded(6) })
    const next = replaceMeal({ meals, index: 2, budget: 500, kitchen: lidl, slots: ['diner'] })
    const others = meals.filter((_, i) => i !== 2)
    const uses = (id) => others.filter((m) => m.recipeId === id).length
    const options = lidl.pool('repas').filter((id) => id !== meals[2].recipeId && uses(id) < 2)
    expect(next.status).toBe('over')
    expect(cartCost(next.meals, lidl)).toBe(Math.min(...options.map((id) => cartCost([...others, meal(id)], lidl))))
  })
})
