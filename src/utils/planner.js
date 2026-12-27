import ingredients from '../data/ingredients.json'
import { SLOTS, slotOf } from '../data/options.js'
import { ingredientById, recipeOf, recipes, sumMacros } from './catalog.js'
import { slotShares } from './coach.js'

// Un repas du plan est { day, slot, recipeId, portions, size, protein } : `portions` compte les convives ;
// `size` et `protein` règlent l'assiette de l'utilisateur (voir plateOf), les autres en ont une ordinaire.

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
const eatenCents = (meal, kitchen) =>
  kitchen.plateOf(meal).cents + kitchen.plateOf({ recipeId: meal.recipeId }).cents * (meal.portions - 1)

export function summarize(meals, kitchen) {
  const { items, stock, total } = buildCart(meals, kitchen)
  const plates = meals.reduce((sum, m) => sum + m.portions, 0)
  const eaten = meals.reduce((sum, meal) => sum + eatenCents(meal, kitchen), 0)
  const separate = meals.reduce((sum, meal) => sum + cartCost([meal], kitchen), 0)
  return {
    items,
    stock,
    total,
    // Même calcul que le prix affiché sur chaque plat : la moyenne tombe juste avec eux.
    perPlate: Math.round(eaten / plates),
    // Le reste du ticket paie la fin des paquets, qui servira plus tard.
    leftovers: Math.max(0, total - eaten),
    // Ce que coûteraient les mêmes repas si on faisait les courses recette par recette.
    savings: separate - total,
  }
}

/** Ce que mange l'utilisateur chaque jour. */
export const dayMacros = (meals, day, kitchen) =>
  sumMacros(meals.filter((m) => m.day === day).map((m) => ({ macros: kitchen.plateOf(m).macros })))

/** Fois où une recette peut servir : deux pour un plat (on cuisine en double), trois au petit-déjeuner et en collation. */
const repeatLimit = (kind, poolSize, count) => Math.max(kind === 'repas' ? 2 : 3, Math.ceil(count / poolSize))
// Un favori passe devant sans revenir à chaque fois ; un plat du menu d'avant laisse sa place.
const FAVORITE_POINTS = -2.5
const RECENT_POINTS = 2.5
// Coût d'un plat qui revient : assez pour l'éviter, sauf si le budget est serré. Le matin, ça gêne moins.
const REPEAT_POINTS = { repas: 6, petit_dejeuner: 2, collation: 2 }

const COMFORT = { day: 0.03, kcal: 0.1, protein: 0.15 }
const ingredientIndex = new Map(ingredients.map((ingredient, i) => [ingredient.id, i]))
const packSizes = ingredients.map((i) => i.pack.size)
const recipeIndex = new Map(recipes.map(({ id }, i) => [id, i]))
const MAIN_PROTEINS = ['viande', 'poisson', 'porc']
const ORDINARY = { size: 1, protein: 1 }
// Assiettes essayées avec le coach, en parts des calories et des protéines du repas : celle qui tombe
// juste, puis d'autres un peu à côté, pour qu'un repas rattrape l'autre ou que le budget tienne.
const VARIANTS = [[1, 1], [0.88, 1], [1.12, 1], [1, 0.85], [1, 1.15], [0.8, 0.8], [1.2, 1.2]]

/** L'aliment qui donne son caractère au plat, pour ne pas servir deux fois du poulet le même jour. */
const baseOf = (recipeId) =>
  recipeOf(recipeId).lines.find(({ id }) => MAIN_PROTEINS.includes(ingredientById.get(id).family))?.id ?? null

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

/** Ce que chaque repas choisi doit apporter à l'utilisateur : { moment: { kcal, protein } }. */
export function slotTargets(needs, slots) {
  return Object.fromEntries(
    Object.entries(slotShares(slots)).map(([slot, share]) => [slot, { kcal: needs.kcal * share, protein: needs.protein * share }]),
  )
}

const sumTargets = (targets) =>
  Object.values(targets).reduce((sum, t) => ({ kcal: sum.kcal + t.kcal, protein: sum.protein + t.protein }), { kcal: 0, protein: 0 })

/**
 * Le plan en cours de composition. Chaque échange met à jour le panier, les journées et
 * les répétitions sans tout recalculer, pour en essayer des milliers en un instant.
 */
function createDraft({ positions, people, kitchen, targets, taste }) {
  const prices = ingredients.map((i) => kitchen.costOf(i.id))
  const quantities = new Float64Array(ingredients.length)
  const target = targets && sumTargets(targets)
  const dayCount = positions.at(-1).day + 1
  const days = Array.from({ length: dayCount }, () => ({ kcal: 0, protein: 0, fat: 0 }))
  const dayScore = new Float64Array(dayCount)
  const used = new Int16Array(recipes.length)
  const picks = positions.map(() => null)
  const mains = positions.map((p, i) => ({ ...p, i })).filter((p) => p.kind === 'repas')
  const rivals = positions.map((p, i) =>
    p.kind === 'repas' ? mains.filter((o) => o.i !== i && Math.abs(o.day - p.day) <= 1).map((o) => ({ i: o.i, sameDay: o.day === p.day })) : [],
  )

  // `nutrition` : écart des journées aux besoins ; `variety` : répétitions, envies et assiettes à côté de leur part.
  const draft = { total: 0, eaten: 0, nutrition: 0, variety: 0, picks, used }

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
    const { r, kcal, protein, plate } = picks[i]
    if (!target) return taste[r]
    const wanted = targets[positions[i].slot]
    const kcalGap = Math.abs(kcal / wanted.kcal - 1)
    const proteinGap = Math.max(0, 1 - protein / wanted.protein)
    // Trois œufs dans une pâte à crêpes pour un : le compte y est, mais ce n'est plus le même plat.
    const twist = Math.max(plate.protein / plate.size, plate.size / plate.protein)
    return taste[r] + 6 * Math.max(0, kcalGap - 0.1) + 8 * Math.max(0, proteinGap - 0.1) + 1.5 * Math.max(0, twist - 1.6)
  }
  const repeats = (i) => REPEAT_POINTS[positions[i].kind] * (used[picks[i].r] - 1)

  const change = (i, sign) => {
    const bundle = picks[i]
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
      const macros = days[positions[i].day]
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
  draft.toMeals = () => picks.map(({ id, plate }, i) => ({ day: positions[i].day, slot: positions[i].slot, recipeId: id, portions: people, ...plate }))
  return draft
}

/** Une recette dans une assiette donnée ({ size, protein }), prête à être posée dans le brouillon. */
function toBundle(recipeId, plate, people, kitchen) {
  const meal = { recipeId, portions: people, ...plate }
  const lines = kitchen.linesOf(meal)
  const { kcal, protein, fat } = kitchen.plateOf(meal).macros
  return {
    id: recipeId,
    r: recipeIndex.get(recipeId),
    plate,
    base: baseOf(recipeId),
    ids: lines.map((l) => ingredientIndex.get(l.id)),
    qty: lines.map((l) => l.qty),
    eaten: eatenCents(meal, kitchen),
    kcal,
    protein,
    fat,
  }
}

/**
 * Compose un menu sur `days` jours pour les repas `slots`, sans dépasser `budget` (centimes).
 * Avec `needs` (calories et protéines par jour), chaque assiette est réglée sur la part de son repas.
 * `banned` : recettes à ne jamais proposer ; `favorites` à préférer ; `recent` (le menu d'avant) à éviter.
 *
 * On part d'un tirage au hasard, puis on essaie des milliers d'échanges en acceptant de moins
 * en moins ceux qui dégradent le menu (recuit simulé), avant de finir par les seuls échanges utiles.
 *
 * status : 'ok' | 'over' (le moins cher trouvé dépasse encore : minCost centimes)
 *          | 'empty' (aucune recette pour le repas `missing`)
 */
export function composeMenu({ days, slots, people = 1, budget, kitchen, filters = [], banned = [], favorites = [], recent = [], needs = null, random = Math.random }) {
  const chosen = SLOTS.filter((s) => slots.includes(s.id))
  const positions = Array.from({ length: days }, (_, day) => chosen.map((s) => ({ day, slot: s.id, kind: s.kind }))).flat()
  const pools = {}
  const limits = {}
  for (const { kind, id } of chosen) {
    pools[kind] = kitchen.pool(kind, filters, banned)
    if (pools[kind].length === 0) return { status: 'empty', meals: [], missing: id }
    limits[kind] = repeatLimit(kind, pools[kind].length, positions.filter((p) => p.kind === kind).length)
  }

  const targets = needs && slotTargets(needs, slots)
  const known = new Map()
  /** Les assiettes possibles d'une recette à ce moment de la journée ; la mieux réglée d'abord. */
  const platesOf = (id, slot) => {
    const key = targets ? `${slot} ${id}` : id
    if (!known.has(key)) {
      const { kcal, protein } = targets?.[slot] ?? {}
      const plates = targets ? VARIANTS.map(([k, p]) => kitchen.fit(id, { kcal: kcal * k, protein: protein * p })) : [ORDINARY]
      const distinct = plates.filter((a, i) => plates.findIndex((b) => b.size === a.size && b.protein === a.protein) === i)
      known.set(key, distinct.map((plate) => toBundle(id, plate, people, kitchen)))
    }
    return known.get(key)
  }

  // L'envie du moment : elle change à chaque tirage, pour que les menus varient. Ce qui attend au frigo passe devant.
  const taste = new Float64Array(recipes.length)
  for (const id of new Set(Object.values(pools).flat())) {
    const { macros, cents } = kitchen.plateOf({ recipeId: id })
    const proteinPerEuro = macros.protein / Math.max(0.2, cents / 100)
    taste[recipeIndex.get(id)] =
      random() * 4 -
      (filters.includes('proteine') ? Math.min(3, proteinPerEuro / 10) : 0) -
      1.2 * Math.min(3, kitchen.freshOf(id)) +
      (favorites.includes(id) ? FAVORITE_POINTS : recent.includes(id) ? RECENT_POINTS : 0)
  }

  const search = (energyOf, { tasty, steps, hot, cold }) => {
    const draft = createDraft({ positions, people, kitchen, targets, taste: tasty ? taste : new Float64Array(taste.length) })
    const candidates = (i) => {
      const { kind } = positions[i]
      return pools[kind].filter((id) => draft.used[recipeIndex.get(id)] < limits[kind])
    }
    positions.forEach((p, i) => draft.set(i, platesOf(pick(candidates(i), random), p.slot)[0]))

    let energy = energyOf(draft)
    let best = { energy, picks: [...draft.picks] }
    for (let step = 0; step < steps; step++) {
      const heat = hot * (cold / hot) ** (step / steps)
      const i = Math.floor(random() * positions.length)
      const before = draft.picks[i]
      const { kind, slot } = positions[i]
      const move = random()
      let undo
      if (needs && move < 0.25) {
        const next = pick(platesOf(before.id, slot), random)
        if (next === before) continue
        draft.set(i, next)
        undo = () => draft.set(i, before)
      } else if (move < 0.35) {
        const j = Math.floor(random() * positions.length)
        const other = draft.picks[j]
        if (positions[j].kind !== kind || other.r === before.r) continue
        draft.set(i, platesOf(other.id, slot)[0])
        draft.set(j, platesOf(before.id, positions[j].slot)[0])
        undo = () => {
          draft.set(i, before)
          draft.set(j, other)
        }
      } else {
        const id = pick(pools[kind], random)
        if (id === before.id || draft.used[recipeIndex.get(id)] >= limits[kind]) continue
        const plates = platesOf(id, slot)
        draft.set(i, random() < 0.6 ? plates[0] : pick(plates, random))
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
        const options = [kept.id, ...candidates(i).filter((id) => id !== kept.id)].flatMap((id) => platesOf(id, positions[i].slot))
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
  }, { tasty: true, steps: Math.min(60_000, 6000 + positions.length * 2000), hot: 12, cold: 0.05 })
  if (menu.total <= budget && menu.isCovered()) return { status: 'ok', meals: menu.toMeals() }

  // Trop juste : on cherche le menu le moins cher qui tienne quand même les besoins.
  // Plusieurs départs : les paquets entiers créent des paliers où une seule recherche peut rester coincée.
  const byPrice = (draft) => draft.total * 0.05 + draft.nutrition + draft.variety * 0.1
  const quick = { tasty: false, steps: Math.min(45_000, 12_000 + positions.length * 1500), hot: 25, cold: 0.5 }
  const cheapest = Array.from({ length: 8 }, () => search(byPrice, quick)).reduce((a, b) => (byPrice(b) < byPrice(a) ? b : a))
  if (cheapest.total <= budget) return { status: 'ok', meals: (cheapest.isCovered() ? cheapest : menu.total <= budget ? menu : cheapest).toMeals() }
  // Les besoins restent hors d'atteinte avec ces recettes, budget ou pas : autant rester dans le budget.
  if (menu.total <= budget && !cheapest.isCovered()) return { status: 'ok', meals: menu.toMeals() }
  return { status: 'over', meals: cheapest.toMeals(), minCost: cheapest.total }
}

/**
 * L'assiette à servir pour ce plat à ce repas : réglée sur ce que les autres repas du jour laissent
 * à manger, sans trop s'éloigner de la part de ce repas. Sans coach, l'assiette ordinaire.
 */
export function plateFor({ recipeId, day, slot, others, needs, slots, kitchen }) {
  if (!needs) return ORDINARY
  const targets = slotTargets(needs, slots)
  const all = sumTargets(targets)
  const rest = dayMacros(others, day, kitchen)
  const own = targets[slot]
  const share = (key) => Math.min(own[key] * 1.35, Math.max(own[key] * 0.7, all[key] - rest[key]))
  return kitchen.fit(recipeId, { kcal: share('kcal'), protein: share('protein') })
}

/**
 * Échange les plats de deux repas ; les convives restent au jour prévu. D'un déjeuner à un dîner,
 * les besoins changent : les deux assiettes sont réglées à nouveau.
 */
export function swapMeals({ meals, from, to, needs, slots, kitchen }) {
  const put = (place, { recipeId, method, size, protein }) => ({ ...place, recipeId, method, size, protein })
  const next = meals.with(from, put(meals[from], meals[to])).with(to, put(meals[to], meals[from]))
  if (!needs || meals[from].slot === meals[to].slot) return next
  for (const index of [from, to]) {
    const others = next.filter((_, i) => i !== index)
    next[index] = { ...next[index], ...plateFor({ ...next[index], others, needs, slots, kitchen }) }
  }
  return next
}

/**
 * Remplace un seul repas, en gardant le jour, le moment et le nombre de convives.
 * status : 'ok' | 'over' (le plan dépassait déjà le budget : alternative la moins chère)
 *          | 'none' (rien ne tient dans le budget) | 'exhausted' (aucune autre recette possible)
 */
export function replaceMeal({ meals, index, budget, kitchen, filters = [], banned = [], rejected = [], needs = null, slots, random = Math.random }) {
  const current = meals[index]
  const { kind } = slotOf(current.slot)
  const pool = kitchen.pool(kind, filters, banned)
  const sameKind = meals.filter((m) => slotOf(m.slot).kind === kind)
  const limit = repeatLimit(kind, pool.length, sameKind.length)
  const timesUsed = (id) => sameKind.filter((m) => m !== current && m.recipeId === id).length
  const candidates = pool.filter((id) => id !== current.recipeId && timesUsed(id) < limit)
  if (candidates.length === 0) return { status: 'exhausted', meals }

  const others = meals.filter((m) => m !== current)
  const target = needs && sumTargets(slotTargets(needs, slots))
  const rest = needs && dayMacros(others, current.day, kitchen)

  const options = candidates.map((id) => {
    const plate = plateFor({ recipeId: id, day: current.day, slot: current.slot, others, needs, slots, kitchen })
    const next = meals.map((meal, i) => (i === index ? { ...meal, recipeId: id, ...plate, method: undefined } : meal))
    const repeated = timesUsed(id) > 0 && kind === 'repas'
    return {
      id,
      meals: next,
      total: cartCost(next, kitchen),
      gap: needs ? dayPenalty(sumMacros([{ macros: rest }, { macros: kitchen.plateOf({ recipeId: id, ...plate }).macros }]), target) : 0,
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

/**
 * Le menu le moins cher où `indexes`, des repas qui ont le même plat, en changent tous ; null si aucun ne tient
 * dans le budget. Leur plat est retiré d'abord : ses paquets ne pèsent plus sur le choix du suivant.
 */
function refill({ meals, indexes, budget, kitchen, filters = [], banned = [], needs = null, slots }) {
  const { slot, recipeId: old } = meals[indexes[0]]
  const { kind } = slotOf(slot)
  const pool = kitchen.pool(kind, filters, banned).filter((id) => id !== old)
  const limit = repeatLimit(kind, pool.length, meals.filter((m) => slotOf(m.slot).kind === kind).length)
  const bare = meals.map((meal, i) => (indexes.includes(i) ? null : meal))
  /** `state` avec ce plat à cette place. */
  const put = (state, index, id) => {
    const { day, slot } = meals[index]
    const plate = plateFor({ recipeId: id, day, slot, others: state.filter(Boolean), needs, slots, kitchen })
    return state.with(index, { ...meals[index], recipeId: id, ...plate, method: undefined })
  }
  /** Le moins cher de ces menus où `id` vient d'entrer. Un plat qui revient trop passe après, mais avant celui dont on ne veut plus. */
  const cheapest = (options) => {
    const priced = options.map(({ id, state }) => {
      const filled = state.filter(Boolean)
      return { id, state, total: cartCost(filled, kitchen), isTooMuch: filled.filter((m) => m.recipeId === id).length > limit }
    })
    const affordable = priced.filter((o) => o.total <= budget)
    return affordable.toSorted((a, b) => a.isTooMuch - b.isTooMuch || a.total - b.total)[0]
  }
  const options = pool.map((id) => ({ id, state: indexes.reduce((state, index) => put(state, index, id), bare) }))
  let last = { state: bare }
  for (const index of indexes) last = last && cheapest(pool.map((id) => ({ id, state: put(last.state, index, id) })))
  return cheapest(last ? [...options, last] : options)?.state ?? null
}

/** Change le plat de plusieurs repas qui ont le même. `status` : 'ok', ou ce qui a empêché l'un d'eux. */
export function replaceMeals({ meals, indexes, ...options }) {
  let status = 'ok'
  let next = meals
  for (const index of indexes) {
    const result = replaceMeal({ ...options, meals: next, index })
    next = result.meals
    if (result.status !== 'ok') status = result.status
  }
  if (status !== 'ok' && indexes.length > 1) {
    const filled = refill({ ...options, meals, indexes })
    if (filled) return { status: 'ok', meals: filled }
  }
  return { status, meals: next }
}
