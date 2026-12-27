import { describe, expect, it } from 'vitest'
import { addDays, dayOf, isIsoDate, isOver, isPast, nextMeal, startDate, todayIndex } from './dates.js'

describe('dates', () => {
  it('compte les jours par-dessus les mois, les années et les changements d’heure', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(todayIndex({ start: '2026-03-27', days: 5 }, '2026-03-30')).toBe(3)
    expect(todayIndex({ start: '2026-10-23', days: 5 }, '2026-10-26')).toBe(3)
  })

  it('reconnaît une vraie date', () => {
    expect(['2026-12-27', '2028-02-29'].every(isIsoDate)).toBe(true)
    expect(['2026-02-29', '2026-13-01', '27/12/2026', '', null, 20261227].some(isIsoDate)).toBe(false)
  })

  it('commence aujourd’hui, demain ou le lundi suivant', () => {
    // Le 27 décembre 2026 est un dimanche, le 28 un lundi.
    expect(startDate('aujourdhui', '2026-12-27')).toBe('2026-12-27')
    expect(startDate('demain', '2026-12-31')).toBe('2027-01-01')
    expect(startDate('lundi', '2026-12-27')).toBe('2026-12-28')
    expect(startDate('lundi', '2026-12-28')).toBe('2027-01-04')
    expect(startDate('lundi', '2026-12-30')).toBe('2027-01-04')
  })

  it('nomme les jours, et numérote ceux d’un menu sans date', () => {
    const names = [0, 1, 2].map((i) => dayOf('2026-12-27', i, '2026-12-27').title)
    expect(names).toEqual(["Aujourd'hui", 'Demain', 'Mardi 29'])
    expect(dayOf('2026-12-27', 2, '2026-12-27')).toMatchObject({ inline: 'mardi 29', short: 'mar', number: 29, isToday: false })
    expect(dayOf(null, 2)).toMatchObject({ title: 'Jour 3', inline: 'le jour 3', short: null, number: 3 })
  })

  it('trouve le prochain repas du jour, puis la fin de la semaine', () => {
    const slots = ['petit_dejeuner', 'dejeuner', 'diner']
    const plan = { start: '2026-12-27', days: 2, meals: [0, 1].flatMap((day) => slots.map((slot) => ({ day, slot }))) }
    const at = (day, hour) => nextMeal(plan, new Date(2026, 11, day, hour))
    expect(at(27, 8)).toMatchObject({ day: 0, slot: 'petit_dejeuner' })
    expect(at(28, 12)).toMatchObject({ day: 1, slot: 'dejeuner' })
    expect(at(28, 16)).toMatchObject({ day: 1, slot: 'diner' })
    expect(at(26, 12)).toBeNull()
    expect(nextMeal({ ...plan, start: null }, new Date(2026, 11, 27, 8))).toBeNull()
    expect([26, 27, 28, 29].map((d) => isOver(plan, `2026-12-${d}`))).toEqual([false, false, false, true])
    expect(isOver({ ...plan, start: null }, '2030-01-01')).toBe(false)
    expect([0, 1, 2].map((i) => isPast('2026-12-27', i, '2026-12-28'))).toEqual([true, false, false])
    expect(isPast(null, 0, '2030-01-01')).toBe(false)
  })
})
