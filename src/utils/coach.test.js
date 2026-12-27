import { describe, expect, it } from 'vitest'
import { ACTIVITIES, AGE, GOALS, GOAL_KCAL, GOAL_PROTEIN, HEIGHT, SEXES, WEIGHT } from '../data/options.js'
import { canLose, dailyNeeds, menuTarget, slotShares, withMacros } from './coach.js'

const profile = { sex: 'homme', age: 30, height: 180, weight: 80, activity: 'leger', goal: 'stable' }

describe('besoins du coach', () => {
  it('applique Mifflin-St Jeor et le facteur d’activité', () => {
    // 10 × 80 + 6,25 × 180 − 5 × 30 + 5 = 1780 ; × 1,375 = 2447,5.
    expect(dailyNeeds(profile)).toMatchObject({ kcal: 2450, spent: 2450, protein: 95, goal: 'stable' })
    expect(dailyNeeds({ ...profile, goal: 'perdre' })).toMatchObject({ kcal: 2080, protein: 130 })
    expect(dailyNeeds({ ...profile, goal: 'muscle' })).toMatchObject({ kcal: 2690, protein: 130 })
  })

  it('ne propose pas de perdre du poids sous un IMC de 20', () => {
    const slim = { ...profile, sex: 'femme', height: 170, weight: 55, goal: 'perdre' }
    expect(canLose(slim)).toBe(false)
    expect(dailyNeeds(slim)).toEqual(dailyNeeds({ ...slim, goal: 'stable' }))
  })

  it('ne descend jamais sous le métabolisme de repos ni sous 1200 kcal, et reste cohérent partout', () => {
    for (const { id: sex } of SEXES) {
      for (const { id: activity } of ACTIVITIES) {
        for (const { id: goal } of GOALS) {
          for (const age of [AGE.min, 45, AGE.max]) {
            for (const height of [HEIGHT.min, 170, HEIGHT.max]) {
              for (const weight of [WEIGHT.min, 75, WEIGHT.max]) {
                const needs = dailyNeeds({ sex, activity, goal, age, height, weight })
                const resting = 10 * weight + 6.25 * height - 5 * age + { homme: 5, femme: -161, neutre: -78 }[sex]
                expect(needs.kcal).toBeGreaterThanOrEqual(Math.min(GOAL_KCAL.max, Math.max(GOAL_KCAL.min, resting - 5)))
                // Hors de ces bornes, un plan du coach serait refusé à la réouverture.
                expect(needs.kcal).toBeLessThanOrEqual(GOAL_KCAL.max)
                expect(needs.protein).toBeGreaterThanOrEqual(GOAL_PROTEIN.min)
                expect(needs.protein).toBeLessThanOrEqual(GOAL_PROTEIN.max)
                expect(needs.carbs).toBeGreaterThan(0)
                expect(Math.abs(4 * needs.protein + 4 * needs.carbs + 9 * needs.fat - needs.kcal)).toBeLessThanOrEqual(12)
              }
            }
          }
        }
      }
    }
  })
})

describe('répartition dans la journée', () => {
  it('partage toute la journée entre les repas choisis', () => {
    const sum = (slots) => Object.values(slotShares(slots)).reduce((a, b) => a + b, 0)
    expect(sum(['petit_dejeuner', 'dejeuner', 'collation', 'diner'])).toBeCloseTo(1)
    // Sans collation, ses calories vont aux trois autres repas.
    expect(sum(['petit_dejeuner', 'dejeuner', 'diner'])).toBeCloseTo(1)
    // Un petit-déjeuner non choisi est pris ailleurs.
    expect(sum(['dejeuner', 'diner'])).toBeCloseTo(0.65 / 0.9)
  })

  it('donne la cible du menu', () => {
    const target = menuTarget(withMacros({ kcal: 2000, protein: 100 }), ['dejeuner', 'diner'])
    expect(target).toMatchObject({ kcal: 1444, protein: 72 })
  })
})
