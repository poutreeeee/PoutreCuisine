import { describe, expect, it } from 'vitest'
import { recipeOf } from './catalog.js'
import {
  DEFAULT_NUTRITION,
  DEFAULT_PREFS,
  DEFAULT_PROFILE,
  needsFrom,
  reviveExtras,
  reviveNutrition,
  revivePantry,
  revivePlan,
  revivePrefs,
  revivePrices,
  reviveRecipes,
  reviveProfile,
} from './saved.js'

const old = { budget: 35, storeId: 'leclerc', people: 2, filters: ['rapide'] }
const { startOn: _, ...settings } = DEFAULT_PREFS
const plan = {
  ...settings,
  mode: 'coach',
  days: 2,
  start: '2026-02-27',
  needs: { kcal: 2000, protein: 100, carbs: 250, fat: 67 },
  meals: [{ day: 1, slot: 'diner', recipeId: 'shakshuka', portions: 2, size: 1.25 }],
  minCost: 1200,
  rejected: ['croque_monsieur'],
}

describe('plans sauvegardés', () => {
  it('garde toutes les recettes des premières versions', () => {
    const first = [
      'spaghetti_bolognaise', 'spaghetti_carbonara', 'penne_thon_tomate', 'penne_epinards_feta', 'gnocchi_courgette_mozza',
      'riz_saute_oeufs', 'curry_pois_chiches', 'poulet_curry_coco', 'poulet_moutarde', 'wraps_poulet', 'quesadillas_haricots',
      'chili_sin_carne', 'couscous_legumes', 'shakshuka', 'omelette_champignons', 'toast_avocat_oeuf', 'croque_monsieur',
      'nouilles_tofu', 'salade_lentilles_feta', 'salade_pois_chiches', 'salade_nicoise', 'saumon_brocoli', 'colin_epinards',
      'saucisses_lentilles', 'hachis_parmentier', 'soupe_poireaux',
    ]
    expect(first.filter((id) => !recipeOf(id))).toEqual([])
  })

  it('répartit sur des jours un plan enregistré comme une simple suite de repas', () => {
    const meals = [
      { recipeId: 'shakshuka', portions: 2 },
      { recipeId: 'poulet_curry_coco', portions: 4 },
      { recipeId: 'croque_monsieur', portions: 2 },
    ]
    const revived = revivePlan({ ...old, meals, minCost: null, rejected: ['shakshuka'] })
    expect(revived).toMatchObject({ ...old, mode: 'budget', days: 2, slots: ['dejeuner', 'diner'], needs: null, rejected: ['shakshuka'] })
    expect(revived.meals).toEqual([
      { recipeId: 'shakshuka', portions: 2, day: 0, slot: 'dejeuner', size: 1 },
      { recipeId: 'poulet_curry_coco', portions: 4, day: 0, slot: 'diner', size: 1 },
      { recipeId: 'croque_monsieur', portions: 2, day: 1, slot: 'dejeuner', size: 1 },
    ])
    // Encore avant : pas même de portions.
    expect(revivePlan({ ...old, recipeIds: ['shakshuka'], rejected: [] }).meals[0].portions).toBe(2)
  })

  it('relit un plan actuel tel quel et refuse un plan abîmé', () => {
    expect(revivePlan(plan)).toEqual(plan)
    const [meal] = plan.meals
    const tuned = { ...plan, meals: [{ ...meal, protein: 1.8 }, { ...meal, day: 0, recipeId: 'maison:poelee:riz+poulet+courgette+huile_olive' }] }
    expect(revivePlan(tuned)).toEqual(tuned)
    for (const bad of [
      null,
      'texte',
      { ...plan, meals: [] },
      { ...plan, meals: 'x' },
      { ...plan, meals: [{ ...meal, recipeId: 'inconnue' }] },
      { ...plan, meals: [{ ...meal, portions: 0 }] },
      { ...plan, meals: [{ ...meal, day: 2 }] },
      { ...plan, meals: [{ ...meal, slot: 'collation' }] },
      { ...plan, meals: [{ ...meal, size: 9 }] },
      { ...plan, meals: [{ ...meal, protein: 0 }] },
      { ...plan, meals: [{ ...meal, recipeId: 'maison:poelee:riz+cailloux' }] },
      { ...old, rejected: [] },
    ]) {
      expect(revivePlan(bad)).toBeUndefined()
    }
    expect(revivePlan({ ...plan, needs: 'x' })).toMatchObject({ mode: 'budget', needs: null })
    // Une date perdue ou impossible ne coûte pas le menu : ses jours sont numérotés.
    for (const start of [undefined, null, '2026-02-30', 'demain', 3]) expect(revivePlan({ ...plan, start })).toEqual({ ...plan, start: null })
  })
})

describe('réglages sauvegardés', () => {
  it('garde les favoris connus, plats inventés compris', () => {
    const invented = 'maison:poelee:riz+poulet+courgette+huile_olive'
    expect(reviveRecipes(['shakshuka', invented, 'inconnue', 'shakshuka', null, 4])).toEqual(['shakshuka', invented])
    expect(reviveRecipes('shakshuka')).toBeUndefined()
  })

  it('convertit le nombre de repas en jours et répare champ par champ', () => {
    expect(revivePrefs({ ...old, meals: 7 })).toEqual({ ...DEFAULT_PREFS, ...old, days: 4 })
    expect(revivePrefs({ ...old, meals: 1 }).days).toBe(1)
    expect(revivePrefs({ days: 99, slots: [], people: 'x', avoid: ['oignon', 'inconnu', 'famille:porc'], equipment: [] })).toEqual({
      ...DEFAULT_PREFS,
      avoid: ['oignon', 'famille:porc'],
      equipment: [],
    })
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

  it('reprend les objectifs saisis avant le coach', () => {
    expect(reviveNutrition({ show: true, mealsPerDay: 2, goalKcal: 2200, goalProtein: 120 })).toEqual({
      show: true,
      source: 'chiffres',
      goalKcal: 2200,
      goalProtein: 120,
    })
    expect(reviveNutrition({ show: true, goalKcal: 2200, goalProtein: null }).source).toBeNull()
    expect(reviveNutrition({ ...DEFAULT_NUTRITION, source: 'bilan' }).source).toBe('bilan')
    expect(reviveNutrition(3)).toBeUndefined()
  })

  it('refuse un bilan incomplet et calcule les besoins selon leur origine', () => {
    expect(reviveProfile(DEFAULT_PROFILE)).toEqual(DEFAULT_PROFILE)
    for (const bad of [null, { ...DEFAULT_PROFILE, age: 12 }, { ...DEFAULT_PROFILE, weight: null }, { ...DEFAULT_PROFILE, goal: 'x' }]) {
      expect(reviveProfile(bad)).toBeUndefined()
    }
    expect(needsFrom(DEFAULT_NUTRITION, DEFAULT_PROFILE)).toBeNull()
    expect(needsFrom({ ...DEFAULT_NUTRITION, source: 'bilan' }, null)).toBeNull()
    expect(needsFrom({ ...DEFAULT_NUTRITION, source: 'bilan' }, DEFAULT_PROFILE).kcal).toBeGreaterThan(1500)
    expect(needsFrom({ source: 'chiffres', goalKcal: 2000, goalProtein: 100 }, DEFAULT_PROFILE)).toMatchObject({ kcal: 2000, protein: 100 })
  })
})
