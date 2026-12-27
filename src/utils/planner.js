import ingredients from '../data/ingredients.json'
import { SIZE, SLOTS, slotOf } from '../data/options.js'
import { ingredientById, recipeById, sumMacros } from './catalog.js'
import { slotShares } from './coach.js'

// Un repas du plan est { day, slot, recipeId, portions, size } :
// `portions` compte les convives, `size` la taille de l'assiette de l'utilisateur (1 = ordinaire).

// La marge absorbe les erreurs de virgule flottante (0,1 + 0,2 > 0,3).
const packsNeeded = (qty, size) => Math.ceil(qty / size - 1e-9)

/**
 * Panier réel : quantités cumulées entre repas, puis arrondies au conditionnement.
 * `items` est à acheter ; `stock` est déjà à la maison et ne coûte rien.
 */
export function buildCart(meals, kitchen) {
  const needs = new Map()
  for (const meal of meals) {
    for (const { id, qty } of kitchen.linesOf(meal)) needs.set(id, (needs.get(id) ?? 0) + qty)
  }
  const items = []
  const stock = []
  for (const [id, qty] of needs) {
    const ingredient = ingredientById.get(id)
    if (kitchen.inStock(id)) {
      stock.push({ ingredient, qty })
    } else {
      const packs = packsNeeded(qty, ingredient.pack.size)
      items.push({ ingredient, qty, packs, cost: packs * kitchen.priceOf(id) })
    }
  }
  return { items, stock, total: items.reduce((sum, i) => sum + i.cost, 0) }
}

export const cartCost = (meals, kitchen) => buildCart(meals, kitchen).total

/** Prix de ce qui est mangé pendant un repas, tous convives compris. */
const eatenCents = ({ recipeId, portions, size }, kitchen) =>
  kitchen.plateOf(recipeId, size).cents + kitchen.plateOf(recipeId).cents * (portions - 1)

export function summarize(meals, kitchen) {
  const { items, stock, total } = buildCart(meals, kitchen)
  const portions = meals.reduce((sum, m) => sum + m.portions, 0)
  const eaten = meals.reduce((sum, meal) => sum + eatenCents(meal, kitchen), 0)
  const separate = meals.reduce((sum, meal) => sum + cartCost([meal], kitchen), 0)
  return {
    items,
    stock,
    total,
    portions,
    // Même calcul que le prix affiché sur chaque recette : la moyenne tombe juste avec les cartes.
    perPortion: Math.round(eaten / portions),
    // Le reste du ticket paie la fin des paquets, qui servira plus tard.
    leftovers: Math.max(0, total - eaten),
    // Ce que coûteraient les mêmes repas si on faisait les courses recette par recette.
    savings: separate - total,
  }
}

/** Ce que mange l'utilisateur chaque jour. */
export const dayMacros = (meals, day, kitchen) =>
  sumMacros(meals.filter((m) => m.day === day).map((m) => ({ macros: kitchen.plateOf(m.recipeId, m.size).macros })))

/** Fois où une recette peut servir : deux pour un plat (on cuisine en double), trois au petit-déjeuner et en collation. */
const repeatLimit = (kind, poolSize, count) => Math.max(kind === 'repas' ? 2 : 3, Math.ceil(count / poolSize))
// Coût d'un plat qui revient : assez pour l'éviter, sauf si le budget est serré.
const REPEAT_POINTS = 6

const COMFORT = { day: 0.03, kcal: 0.1, protein: 0.15 }
const ingredientIndex = new Map(ingredients.map((ingredient, i) => [ingredient.id, i]))
const packSizes = ingredients.map((i) => i.pack.size)
const recipeIndex = new Map([...recipeById.keys()].map((id, i) => [id, i]))
const SIZES = Array.from({ length: (SIZE.max - SIZE.min) / SIZE.step + 1 }, (_, i) => SIZE.min + i * SIZE.step)
const MAIN_PROTEINS = ['viande', 'poisson', 'porc']

/** L'aliment qui donne son caractère au plat, pour ne pas servir deux fois du poulet le même jour. */
const baseOf = (recipeId) =>
  recipeById.get(recipeId).lines.find(({ id }) => MAIN_PROTEINS.includes(ingredientById.get(id).family))?.id ?? null

const pick = (list, random) => list[Math.floor(random() * list.length)]

/** Écart d'une journée à l'objectif, en points : 0 = parfait, une dizaine = nettement à côté. */
function dayPenalty({ kcal, protein, fat }, target) {
  const kcalGap = Math.abs(kcal - target.kcal) / target.kcal
  const proteinGap = Math.max(0, target.protein - protein) / target.protein
  const fatExcess = Math.max(0, (fat * 9) / Math.max(1, kcal) - 0.38)
  return (
    30 * kcalGap +
    200 * Math.max(0, kcalGap - COMFORT.day * 2) +
    20 * proteinGap +
    100 * Math.max(0, proteinGap - COMFORT.day * 2) +
    20 * fatExcess
  )
}

/** Vrai si la journée couvre assez les besoins pour être proposée. */
export const isCovered = ({ kcal, protein }, target) =>
  kcal >= target.kcal * (1 - COMFORT.kcal) &&
  kcal <= target.kcal * (1 + COMFORT.kcal) &&
  protein >= target.protein * (1 - COMFORT.protein)

/**
 * Le plan en cours de composition. Chaque échange met à jour le panier, les journées et
 * les répétitions sans tout recalculer, pour en essayer des milliers en un instant.
 */
function createDraft({ positions, people, kitchen, needs, slots, bundles, taste }) {
  const prices = ingredients.map((i) => kitchen.costOf(i.id))
  const quantities = new Float64Array(ingredients.length)
  const shares = slotShares(slots)
  const covered = positions.filter((p) => p.day === 0).reduce((sum, p) => sum + shares[p.slot], 0)
  const target = needs && { kcal: needs.kcal * covered, protein: needs.protein * covered }
  const dayCount = positions.at(-1).day + 1
  const days = Array.from({ length: dayCount }, () => ({ kcal: 0, protein: 0, fat: 0 }))
  const dayScore = new Float64Array(dayCount)
  const used = new Int16Array(recipeById.size)
  const picks = positions.map(() => null)
  const mains = positions.map((p, i) => ({ ...p, i })).filter((p) => p.kind === 'repas')
  const rivals = positions.map((p, i) =>
    p.kind === 'repas' ? mains.filter((o) => o.i !== i && Math.abs(o.day - p.day) <= 1).map((o) => ({ i: o.i, sameDay: o.day === p.day })) : [],
  )

  // `nutrition` : écart aux besoins ; `variety` : répétitions, envies et tailles d'assiette.
  const draft = { total: 0, eaten: 0, nutrition: 0, variety: 0, picks, used, days, target, shares }

  /** Le même plat deux fois le même jour ou deux jours de suite, ou la même viande midi et soir. */
  const clash = (i) => {
    const mine = picks[i]
    let points = 0
    for (const { i: j, sameDay } of rivals[i]) {
      const other = picks[j]
      if (!other) continue
      if (other.r === mine.r) points += sameDay ? 12 : 2
      else if (sameDay && mine.base && other.base === mine.base) points += 2
    }
    return points
  }
  const own = (i) => {
    const { r, size, kcal } = picks[i]
    const wanted = target ? needs.kcal * shares[positions[i].slot] : 0
    const slotGap = target ? Math.max(0, Math.abs(kcal - wanted) / wanted - 0.25) * 3 : 0
    return taste[r] + slotGap + 0.4 * Math.abs(size - 1)
  }
  const repeats = (i) => (positions[i].kind === 'repas' ? REPEAT_POINTS * (used[picks[i].r] - 1) : 0)

  const change = (i, sign) => {
    const bundle = picks[i]
    const day = positions[i].day
    for (let k = 0; k < bundle.ids.length; k++) {
      const id = bundle.ids[k]
      if (prices[id] === 0) continue
      const before = quantities[id]
      const after = before + sign * bundle.qty[k]
      quantities[id] = after
      draft.total += (packsNeeded(after, packSizes[id]) - packsNeeded(before, packSizes[id])) * prices[id]
    }
    draft.eaten += sign * bundle.eaten
    used[bundle.r] += sign
    if (target) {
      const macros = days[day]
      macros.kcal += sign * bundle.kcal
      macros.protein += sign * bundle.protein
      macros.fat += sign * bundle.fat
    }
  }
  const rescoreDay = (day) => {
    if (!target) return
    draft.nutrition -= dayScore[day]
    dayScore[day] = dayPenalty(days[day], target)
    draft.nutrition += dayScore[day]
  }

  draft.set = (i, bundle) => {
    if (picks[i]) {
      draft.variety -= clash(i) + own(i) + repeats(i)
      change(i, -1)
    }
    picks[i] = bundle
    change(i, 1)
    draft.variety += clash(i) + own(i) + repeats(i)
    rescoreDay(positions[i].day)
  }
  draft.isCovered = () => !target || days.every((day) => isCovered(day, target))
  draft.toMeals = () =>
    picks.map(({ id, size }, i) => ({ day: positions[i].day, slot: positions[i].slot, recipeId: id, portions: people, size }))
  /** Taille d'assiette qui approche le mieux les calories de ce repas. */
  draft.fit = (recipeId, slot) => {
    const sizes = bundles.get(recipeId)
    if (!target) return sizes[0]
    const wanted = needs.kcal * shares[slot]
    return sizes.reduce((a, b) => (Math.abs(b.kcal - wanted) < Math.abs(a.kcal - wanted) ? b : a))
  }
  return draft
}

/** Une recette dans chaque taille d'assiette, prête à être posée dans le brouillon. */
function toBundles(recipeId, people, kitchen, sizes) {
  return sizes.map((size, s) => {
    const lines = kitchen.linesOf({ recipeId, portions: people, size })
    const { kcal, protein, fat } = kitchen.plateOf(recipeId, size).macros
    return {
      id: recipeId,
      r: recipeIndex.get(recipeId),
      s,
      size,
      base: baseOf(recipeId),
      ids: lines.map((l) => ingredientIndex.get(l.id)),
      qty: lines.map((l) => l.qty),
      eaten: eatenCents({ recipeId, portions: people, size }, kitchen),
      kcal,
      protein,
      fat,
    }
  })
}

/**
 * Compose un menu sur `days` jours pour les repas `slots`, sans dépasser `budget` (centimes).
 * Avec `needs` (calories et protéines par jour), chaque journée vise aussi ces besoins.
 *
 * On part d'un tirage au hasard, puis on essaie des milliers d'échanges en acceptant de moins
 * en moins ceux qui dégradent le menu (recuit simulé), avant de finir par les seuls échanges utiles.
 *
 * status : 'ok' | 'over' (le moins cher trouvé dépasse encore : minCost centimes)
 *          | 'empty' (aucune recette pour le repas `missing`)
 */
export function composeMenu({ days, slots, people = 1, budget, kitchen, filters = [], needs = null, random = Math.random }) {
  const chosen = SLOTS.filter((s) => slots.includes(s.id))
  const positions = Array.from({ length: days }, (_, day) => chosen.map((s) => ({ day, slot: s.id, kind: s.kind }))).flat()
  const pools = {}
  const limits = {}
  for (const { kind, id } of chosen) {
    pools[kind] = kitchen.pool(kind, filters)
    if (pools[kind].length === 0) return { status: 'empty', meals: [], missing: id }
    limits[kind] = repeatLimit(kind, pools[kind].length, positions.filter((p) => p.kind === kind).length)
  }

  const ids = [...new Set(Object.values(pools).flat())]
  const bundles = new Map(ids.map((id) => [id, toBundles(id, people, kitchen, needs ? SIZES : [1])]))
  // L'envie du moment : elle change à chaque tirage, pour que les menus varient.
  const taste = new Float64Array(recipeById.size)
  for (const id of ids) {
    const { macros, cents } = kitchen.plateOf(id)
    const proteinPerEuro = macros.protein / Math.max(0.2, cents / 100)
    taste[recipeIndex.get(id)] = random() * 4 - (filters.includes('proteine') ? Math.min(3, proteinPerEuro / 10) : 0)
  }

  const search = (energyOf, tasty) => {
    const draft = createDraft({ positions, people, kitchen, needs, slots, bundles, taste: tasty ? taste : new Float64Array(taste.length) })
    const candidates = (i) => {
      const { kind } = positions[i]
      return pools[kind].filter((id) => draft.used[recipeIndex.get(id)] < limits[kind])
    }
    positions.forEach((p, i) => draft.set(i, draft.fit(pick(candidates(i), random), p.slot)))

    let energy = energyOf(draft)
    let best = { energy, picks: [...draft.picks] }
    const steps = Math.min(60_000, 6000 + positions.length * 2000)
    for (let step = 0; step < steps; step++) {
      const heat = 12 * (0.05 / 12) ** (step / steps)
      const i = Math.floor(random() * positions.length)
      const before = draft.picks[i]
      const { kind, slot } = positions[i]
      const move = random()
      let undo
      if (needs && move < 0.3) {
        const next = bundles.get(before.id)[before.s + (random() < 0.5 ? -1 : 1)]
        if (!next) continue
        draft.set(i, next)
        undo = () => draft.set(i, before)
      } else if (move < 0.4) {
        const j = Math.floor(random() * positions.length)
        const other = draft.picks[j]
        if (positions[j].kind !== kind || other.r === before.r) continue
        draft.set(i, other)
        draft.set(j, before)
        undo = () => {
          draft.set(i, before)
          draft.set(j, other)
        }
      } else {
        const id = pick(pools[kind], random)
        if (id === before.id || draft.used[recipeIndex.get(id)] >= limits[kind]) continue
        const fitted = draft.fit(id, slot)
        const nudged = bundles.get(id)[fitted.s + Math.floor(random() * 3) - 1] ?? fitted
        draft.set(i, nudged)
        undo = () => draft.set(i, before)
      }
      const next = energyOf(draft)
      if (next <= energy || random() < Math.exp((energy - next) / heat)) {
        energy = next
        if (energy < best.energy - 1e-9) best = { energy, picks: [...draft.picks] }
      } else {
        undo()
      }
    }

    // Finition : plus aucun échange d'une seule recette n'améliore le menu.
    best.picks.forEach((bundle, i) => draft.set(i, bundle))
    energy = energyOf(draft)
    for (let improved = true; improved; ) {
      improved = false
      for (let i = 0; i < positions.length; i++) {
        let kept = draft.picks[i]
        const options = [kept.id, ...candidates(i).filter((id) => id !== kept.id)].flatMap((id) => bundles.get(id))
        for (const option of options) {
          draft.set(i, option)
          const next = energyOf(draft)
          if (next < energy - 1e-9) {
            energy = next
            kept = option
            improved = true
          }
        }
        draft.set(i, kept)
      }
    }
    return draft
  }

  const menu = search((draft) => {
    const over = draft.total - budget
    // Un léger poids sur les restes de paquets favorise les recettes qui partagent leurs ingrédients.
    return draft.nutrition + draft.variety + (draft.total - draft.eaten) * 0.006 + (over > 0 ? 6 + over * 0.1 : 0)
  }, true)
  if (menu.total <= budget && menu.isCovered()) return { status: 'ok', meals: menu.toMeals() }

  // Trop juste : on cherche le menu le moins cher qui tienne quand même les besoins.
  // Plusieurs départs : les paquets entiers créent des paliers où une seule recherche peut rester coincée.
  const byPrice = (draft) => draft.total * 0.05 + draft.nutrition + draft.variety * 0.1
  const cheapest = Array.from({ length: 4 }, () => search(byPrice, false)).reduce((a, b) => (byPrice(b) < byPrice(a) ? b : a))
  if (cheapest.total <= budget) return { status: 'ok', meals: (cheapest.isCovered() ? cheapest : menu.total <= budget ? menu : cheapest).toMeals() }
  // Les besoins restent hors d'atteinte avec ces recettes, budget ou pas : autant rester dans le budget.
  if (menu.total <= budget && !cheapest.isCovered()) return { status: 'ok', meals: menu.toMeals() }
  return { status: 'over', meals: cheapest.toMeals(), minCost: cheapest.total }
}

/**
 * Remplace un seul repas, en gardant le jour, le moment et le nombre de convives.
 * status : 'ok' | 'over' (le plan dépassait déjà le budget : alternative la moins chère)
 *          | 'none' (rien ne tient dans le budget) | 'exhausted' (aucune autre recette possible)
 */
export function replaceMeal({ meals, index, budget, kitchen, filters = [], rejected = [], needs = null, slots, random = Math.random }) {
  const current = meals[index]
  const { kind } = slotOf(current.slot)
  const pool = kitchen.pool(kind, filters)
  const sameKind = meals.filter((m) => slotOf(m.slot).kind === kind)
  const limit = repeatLimit(kind, pool.length, sameKind.length)
  const timesUsed = (id) => sameKind.filter((m) => m !== current && m.recipeId === id).length
  const candidates = pool.filter((id) => id !== current.recipeId && timesUsed(id) < limit)
  if (candidates.length === 0) return { status: 'exhausted', meals }

  // L'assiette de remplacement comble ce que les autres repas du jour laissent à manger.
  const target = needs && { kcal: 0, protein: 0 }
  let rest = null
  if (needs) {
    const shares = slotShares(slots)
    const covered = Object.values(shares).reduce((sum, share) => sum + share, 0)
    target.kcal = needs.kcal * covered
    target.protein = needs.protein * covered
    rest = dayMacros(meals.filter((m) => m !== current), current.day, kitchen)
  }
  const gapOf = (id, size) => {
    const { kcal, protein, fat } = kitchen.plateOf(id, size).macros
    return dayPenalty({ kcal: rest.kcal + kcal, protein: rest.protein + protein, fat: rest.fat + fat }, target)
  }

  const options = candidates.map((id) => {
    const size = needs ? SIZES.reduce((a, b) => (gapOf(id, b) < gapOf(id, a) ? b : a)) : 1
    const next = meals.map((meal, i) => (i === index ? { ...meal, recipeId: id, size, method: undefined } : meal))
    const repeated = timesUsed(id) > 0 && kind === 'repas'
    return {
      id,
      meals: next,
      total: cartCost(next, kitchen),
      gap: needs ? gapOf(id, size) : 0,
      // Jamais vues d'abord, puis les plus anciennes écartées ; un plat déjà au menu en dernier.
      wait: (repeated ? 1000 : 0) + (rejected.lastIndexOf(id) + 1),
    }
  })

  const affordable = options.filter((o) => o.total <= budget)
  if (affordable.length > 0) {
    const soonest = Math.min(...affordable.map((o) => o.wait))
    const ready = affordable.filter((o) => o.wait === soonest).toSorted((a, b) => a.gap - b.gap)
    // Parmi celles qui conviennent à peu près aussi bien, une au hasard.
    const good = ready.filter((o) => o.gap <= ready[0].gap + 4)
    return { status: 'ok', meals: pick(good, random).meals }
  }
  if (cartCost(meals, kitchen) > budget) {
    return { status: 'over', meals: options.reduce((a, b) => (b.total < a.total ? b : a)).meals }
  }
  return { status: 'none', meals }
}
