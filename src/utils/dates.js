import { slotOf } from '../data/options.js'

// Les jours sont écrits « 2026-01-31 », dans l'heure du téléphone.

const pad = (n) => String(n).padStart(2, '0')
export const isoOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
/** À midi : le passage à l'heure d'été ne fait pas changer de jour. */
const dateOf = (iso) => {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}
export const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && isoOf(dateOf(v)) === v

export const todayIso = () => isoOf(new Date())
export function addDays(iso, n) {
  const date = dateOf(iso)
  date.setDate(date.getDate() + n)
  return isoOf(date)
}
const daysBetween = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 86_400_000)

/** Premier jour du menu : 'aujourdhui', 'demain' ou 'lundi' (le prochain, jamais aujourd'hui). */
export function startDate(startOn, today = todayIso()) {
  if (startOn === 'demain') return addDays(today, 1)
  if (startOn === 'lundi') return addDays(today, 8 - (dateOf(today).getDay() || 7))
  return today
}

const weekdayFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Le jour numéro `index` d'un menu qui commence le `start` (null : menu d'avant les dates).
 * `title` : « Lundi 28 » ; `inline` : le même au fil d'une phrase ; `short` et `number` : la pastille.
 */
export function dayOf(start, index, today = todayIso()) {
  if (!start) return { title: `Jour ${index + 1}`, inline: `le jour ${index + 1}`, short: null, number: index + 1, isToday: false }
  const iso = addDays(start, index)
  const date = dateOf(iso)
  const weekday = weekdayFormat.format(date)
  const near = { 0: "aujourd'hui", 1: 'demain' }[daysBetween(today, iso)]
  const inline = near ?? `${weekday} ${date.getDate()}`
  return { title: capital(inline), inline, short: weekday.slice(0, 3), number: date.getDate(), isToday: iso === today }
}

/** Rang du jour d'aujourd'hui dans le menu, ou null s'il n'y est pas. */
export function todayIndex({ start, days }, today = todayIso()) {
  if (!start) return null
  const index = daysBetween(start, today)
  return index >= 0 && index < days ? index : null
}

/** Vrai pour un jour du menu déjà passé. */
export const isPast = (start, index, today = todayIso()) => Boolean(start) && daysBetween(start, today) > index

/** Le prochain repas prévu aujourd'hui, ou null. */
export function nextMeal(plan, now = new Date()) {
  const index = todayIndex(plan, isoOf(now))
  const hour = now.getHours() + now.getMinutes() / 60
  return plan.meals.find((meal) => meal.day === index && slotOf(meal.slot).until > hour) ?? null
}

/** Vrai quand le dernier jour du menu est passé. */
export const isOver = ({ start, days }, today = todayIso()) => Boolean(start) && daysBetween(start, today) >= days
