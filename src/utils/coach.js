import { ACTIVITIES, GOAL_KCAL, SLOTS } from '../data/options.js'

// Estimations pour adultes en bonne santé : formule de Mifflin-St Jeor pour la dépense au
// repos, multipliée par un facteur d'activité. Ce n'est pas un avis médical.

const SEX_OFFSET = { homme: 5, femme: -161, neutre: -78 }
const PROTEIN_PER_KG = { perdre: 1.6, stable: 1.2, muscle: 1.6 }
const FAT_SHARE = 0.3

const roundTo = (n, step) => Math.round(n / step) * step

export const bmiOf = ({ height, weight }) => weight / (height / 100) ** 2

/** Sous un IMC de 20, l'app ne propose pas de perdre du poids. */
export const canLose = (profile) => bmiOf(profile) >= 20

/** Calories et macros visées par jour, à partir du bilan. */
export function dailyNeeds(profile) {
  const { sex, age, height, weight, activity } = profile
  const goal = profile.goal === 'perdre' && !canLose(profile) ? 'stable' : profile.goal
  const resting = 10 * weight + 6.25 * height - 5 * age + SEX_OFFSET[sex]
  const spent = resting * ACTIVITIES.find((a) => a.id === activity).factor
  const wanted = { perdre: spent * 0.85, stable: spent, muscle: spent * 1.1 }[goal]
  // Une perte de poids ne descend pas sous la dépense au repos, et tout reste dans les limites de l'app.
  const kcal = Math.min(GOAL_KCAL.max, roundTo(Math.max(wanted, goal === 'perdre' ? resting : 0, GOAL_KCAL.min), 10))

  // Au-delà d'un IMC de 27, le poids en plus ne demande pas autant de protéines.
  const leanWeight = Math.min(weight, 27 * (height / 100) ** 2)
  return withMacros({ kcal, protein: roundTo(leanWeight * PROTEIN_PER_KG[goal], 5) }, { goal, spent: roundTo(spent, 10) })
}

/** Complète des calories et des protéines : 30 % de lipides, le reste en glucides. */
export function withMacros({ kcal, protein }, extra = {}) {
  const fat = Math.round((kcal * FAT_SHARE) / 9)
  return { ...extra, kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) }
}

/**
 * Part de la journée couverte par chaque repas choisi. Sans collation, les trois
 * repas se partagent toute la journée ; un autre repas absent est pris ailleurs.
 */
export function slotShares(slots) {
  const all = slots.includes('collation') ? 1 : 0.9
  return Object.fromEntries(SLOTS.filter((s) => slots.includes(s.id)).map((s) => [s.id, s.share / all]))
}

/** Ce que le menu doit apporter chaque jour, sur les seuls repas choisis. */
export function menuTarget(needs, slots) {
  const covered = Object.values(slotShares(slots)).reduce((sum, share) => sum + share, 0)
  return {
    covered,
    ...Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((key) => [key, Math.round(needs[key] * covered)])),
  }
}
