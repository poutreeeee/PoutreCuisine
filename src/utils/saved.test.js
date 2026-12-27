import { describe, expect, it } from 'vitest'
import {
  DEFAULT_NUTRITION,
  reviveExtras,
  reviveNutrition,
  revivePantry,
  revivePlan,
  revivePrefs,
  revivePrices,
} from './saved.js'

const request = { budget: 35, storeId: 'lidl', people: 2, filters: ['rapide'] }

describe('données sauvegardées', () => {
  it('convertit un plan enregistré avant les portions par recette', () => {
    const old = { ...request, recipeIds: ['shakshuka', 'poulet_curry_coco'], minCost: null, rejected: ['shakshuka'] }
    expect(revivePlan(old)).toEqual({
      ...request,
      meals: [
        { recipeId: 'shakshuka', portions: 2 },
        { recipeId: 'poulet_curry_coco', portions: 2 },
      ],
      minCost: null,
      rejected: ['shakshuka'],
    })
  })

  it('relit un plan actuel tel quel et refuse un plan abîmé', () => {
    const plan = { ...request, meals: [{ recipeId: 'shakshuka', portions: 5 }], minCost: 1200, rejected: [] }
    expect(revivePlan(plan)).toEqual(plan)
    for (const bad of [
      null,
      'texte',
      { ...plan, meals: [] },
      { ...plan, meals: [{ recipeId: 'inconnue', portions: 1 }] },
      { ...plan, meals: [{ recipeId: 'shakshuka', portions: 0 }] },
      { ...plan, storeId: 'inconnu' },
      { ...request, rejected: [] },
    ]) {
      expect(revivePlan(bad)).toBeUndefined()
    }
  })

  it('contrôle les préférences', () => {
    expect(revivePrefs({ ...request, meals: 7 })).toEqual({ ...request, meals: 7 })
    expect(revivePrefs({ ...request, meals: 99 })).toBeUndefined()
    expect(revivePrefs(null)).toBeUndefined()
  })

  it('écarte les entrées inconnues sans perdre les autres', () => {
    expect(revivePantry(['riz', 'inconnu', 'oeuf'])).toEqual(['riz', 'oeuf'])
    expect(revivePrices({ lidl: { riz: 199, inconnu: 5, oeuf: -1, thon: 'x' }, ailleurs: { riz: 1 } })).toEqual({
      lidl: { riz: 199 },
    })
    const extra = { id: 'a', name: 'Eau', aisle: 'Boissons', cents: null }
    expect(reviveExtras([extra, { ...extra, aisle: 'Inconnu' }, { ...extra, cents: 'x' }, null])).toEqual([extra])
    expect([revivePantry({}), revivePrices([]), reviveExtras('x')]).toEqual([undefined, undefined, undefined])
  })

  it('répare les réglages nutrition champ par champ', () => {
    expect(reviveNutrition({ show: true, mealsPerDay: 99, goalKcal: 2200, goalProtein: 'x' })).toEqual({
      show: true,
      mealsPerDay: DEFAULT_NUTRITION.mealsPerDay,
      goalKcal: 2200,
      goalProtein: null,
    })
    expect(reviveNutrition(3)).toBeUndefined()
  })
})
