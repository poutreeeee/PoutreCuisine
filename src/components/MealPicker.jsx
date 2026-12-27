import { useEffect, useRef, useState } from 'react'
import { slotOf } from '../data/options.js'
import { recipeOf } from '../utils/catalog.js'
import { dayOf } from '../utils/dates.js'

/** Bouton `action` qui déplie les repas du menu où l'on peut ranger un plat ; `accepts` dit lesquels. */
export default function MealPicker({ plan, accepts, action, title, icon: Icon, primary = false, onPick }) {
  const [open, setOpen] = useState(false)
  const titleRef = useRef(null)
  const buttonRef = useRef(null)
  const wasOpen = useRef(false)
  // Le bouton et la liste se remplacent : le clavier suit de l'un à l'autre.
  useEffect(() => {
    if (open) titleRef.current.focus()
    else if (wasOpen.current) buttonRef.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])
  const places = plan.meals.map((meal, index) => ({ meal, index })).filter(({ meal, index }) => accepts(meal, index))
  if (places.length === 0) return null
  if (!open) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        className={`touche flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-semibold ${primary ? 'bg-basilic text-white' : 'bg-basilic-clair text-basilic'}`}
      >
        {Icon && <Icon size={19} strokeWidth={2.4} aria-hidden="true" />}
        {action}
      </button>
    )
  }
  return (
    <div className="animate-apparait pt-2">
      <h3 ref={titleRef} tabIndex={-1} className="mb-1 font-display text-xl font-bold outline-none">
        {title}
      </h3>
      <ul>
        {places.map(({ meal, index }) => (
          <li key={index} className="border-t border-trait first:border-0">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onPick(index)
              }}
              className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"
            >
              <span className="font-medium">{recipeOf(meal.recipeId).name}</span>
              <span className="shrink-0 text-right text-sm text-doux">
                {dayOf(plan.start, meal.day).title}
                <br />
                {slotOf(meal.slot).name}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
