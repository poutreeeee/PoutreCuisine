import { describe, expect, it } from 'vitest'
import ingredients from '../data/ingredients.json'
import { FAMILIES, SLOTS, STORES } from '../data/options.js'

import { menuTarget } from './coach.js'
import { cartCost, composeMenu, dayMacros, isCovered, replaceMeal, slotTargets, summarize } from './planner.js'
import { seeded } from './random.js'
import { cost, EVERYTHING, idsOf, kitchenOf, lidl, MAINS, mostRepeated, toMeals } from './testing.js'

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
  }, 20_000)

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

describe('goûts', () => {
  const request = { days: 4, slots: MAINS, budget: 9000, kitchen: lidl }
  const menus = (extra) => Array.from({ length: 6 }, (_, i) => idsOf(composeMenu({ ...request, ...extra, random: seeded(i) })))

  it('ne propose jamais un plat écarté, ni à la composition ni au remplacement', () => {
    const [kept, ...others] = lidl.pool('repas')
    const banned = others.slice(2)
    for (const ids of menus({ banned })) expect(ids.filter((id) => banned.includes(id))).toEqual([])
    const meals = toMeals([kept])
    for (let i = 0; i < 6; i++) {
      const next = replaceMeal({ meals, index: 0, budget: 9000, kitchen: lidl, banned, slots: MAINS, random: seeded(i) })
      expect(others.slice(0, 2)).toContain(next.meals[0].recipeId)
    }
    expect(composeMenu({ ...request, banned: lidl.pool('repas') })).toMatchObject({ status: 'empty', missing: 'dejeuner' })
  })

  it('ramène plus souvent les favoris, et laisse reposer le menu d’avant', () => {
    const some = lidl.pool('repas').filter((_, i) => i % 14 === 0)
    const share = (all) => all.flat().filter((id) => some.includes(id)).length
    const usual = share(menus({}))
    expect(share(menus({ favorites: some }))).toBeGreaterThan(usual + 8)
    const [before] = menus({})
    const again = composeMenu({ ...request, recent: before, random: seeded(0) })
    expect(idsOf(again).filter((id) => before.includes(id)).length).toBeLessThanOrEqual(1)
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
