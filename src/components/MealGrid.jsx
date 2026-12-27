import { motion } from 'motion/react'
import { DAYS, SLOTS } from '../data/options.js'
import { snap } from './Controls.jsx'
import { SLOT_LOOK } from './icons.jsx'

const dayNumbers = Array.from({ length: DAYS.max }, (_, i) => i + 1)
const FOCUS = 'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic'

/** Combien de jours, et quels repas chaque jour : chaque case montre les repas à cuisiner ce jour-là. */
export default function MealGrid({ days, slots, onChange }) {
  const toggle = (id) => {
    const next = slots.includes(id) ? slots.filter((s) => s !== id) : [...slots, id]
    // Il faut au moins un repas par jour.
    if (next.length > 0) onChange({ slots: SLOTS.map((s) => s.id).filter((s) => next.includes(s)) })
  }

  return (
    <div className="rounded-2xl bg-white p-3">
      <fieldset>
        <legend className="mb-2 px-1 font-medium">Combien de jours ?</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {dayNumbers.map((n) => {
            const on = n <= days
            return (
              <motion.label key={n} whileTap={{ scale: 0.88 }} transition={snap} className="relative">
                <input
                  type="radio"
                  name="days"
                  value={n}
                  aria-label={n === 1 ? '1 jour' : `${n} jours`}
                  checked={days === n}
                  onChange={() => onChange({ days: n })}
                  className="peer sr-only"
                />
                <span
                  className={`flex h-14 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200 ${FOCUS} ${
                    n === days ? 'bg-basilic text-white' : on ? 'bg-basilic-clair text-basilic' : 'bg-fond text-doux'
                  }`}
                  // Les cases s'allument l'une après l'autre jusqu'au jour choisi.
                  style={{ transitionDelay: `${on ? n * 18 : 0}ms` }}
                >
                  <span className="font-display text-lg leading-none font-bold tabular-nums">{n}</span>
                  <span aria-hidden="true" className="flex h-1.5 gap-0.5">
                    {SLOTS.filter((s) => slots.includes(s.id)).map((s) => (
                      <motion.span
                        key={s.id}
                        initial={{ scale: 0 }}
                        animate={{ scale: on ? 1 : 0 }}
                        transition={{ ...snap, delay: on ? n * 0.018 : 0 }}
                        className={`size-1.5 rounded-full ${n === days ? 'bg-etiquette' : SLOT_LOOK[s.id].dot}`}
                      />
                    ))}
                  </span>
                </span>
              </motion.label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="mb-2 flex w-full justify-between px-1">
          <span className="font-medium">Quels repas ?</span>
          <span className="text-doux">{slots.length} par jour</span>
        </legend>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {SLOTS.map(({ id, short }) => {
            const on = slots.includes(id)
            const { icon: Icon, soft, text } = SLOT_LOOK[id]
            return (
              <motion.label key={id} whileTap={{ scale: 0.94 }} transition={snap} className="relative">
                <input type="checkbox" checked={on} onChange={() => toggle(id)} className="peer sr-only" />
                <span
                  className={`flex min-h-12 items-center gap-2 rounded-xl border-2 px-3 font-semibold transition-colors ${FOCUS} ${
                    on ? `border-transparent ${soft} ${text}` : 'border-trait text-doux'
                  }`}
                >
                  <motion.span aria-hidden="true" animate={on ? { rotate: [0, -18, 12, 0], scale: [1, 1.25, 1] } : { rotate: 0, scale: 1 }} transition={{ duration: 0.45 }}>
                    <Icon size={20} strokeWidth={2.4} />
                  </motion.span>
                  {short}
                </span>
              </motion.label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
