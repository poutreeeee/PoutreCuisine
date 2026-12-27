import { useEffect, useRef } from 'react'
import { RefreshCw } from 'lucide-react'
import { slotOf } from '../data/options.js'
import { ingredientById, recipeOf } from '../utils/catalog.js'
import { menuTarget } from '../utils/coach.js'
import { dayOf } from '../utils/dates.js'
import { formatInteger, formatPlatePrice, listNames } from '../utils/format.js'
import { dayMacros } from '../utils/planner.js'
import { isCalm, Switch } from './Controls.jsx'
import Plate from './Plate.jsx'

function Meal({ id, meal, kitchen, showMacros, notice, onOpen, onReplace }) {
  const { name } = recipeOf(meal.recipeId)
  const { cents, macros } = kitchen.plateOf(meal)
  const conflicts = kitchen.conflictsOf(meal.recipeId).map((id) => ingredientById.get(id).name)
  return (
    <li className="relative flex min-h-50 items-center border-t border-trait first:border-0 lg:min-h-64 lg:first:border-t">
      <div className="absolute -right-16 w-[min(62%,17rem)] lg:right-0 lg:w-56">
        <div className="passe">
          <Plate key={meal.recipeId} recipeId={meal.recipeId} layers={kitchen.layersOf(meal.recipeId)} className="w-full animate-roule" />
        </div>
      </div>
      <div className="relative w-[56%] py-5 lg:w-[calc(100%-15.5rem)]">
        <p className="text-sm text-doux">{slotOf(meal.slot).name}</p>
        <h3 className="mt-1 font-display text-[1.4rem] leading-[1.08] font-bold text-balance">
          {/* Toute la ligne ouvre la recette ; « Changer » est posé par-dessus. */}
          <button
            id={id}
            type="button"
            onClick={onOpen}
            className="text-left outline-none after:absolute after:inset-y-0 after:-right-[78%] after:left-0 focus-visible:underline focus-visible:decoration-basilic focus-visible:decoration-4"
          >
            {name}
          </button>
        </h3>
        <p className="mt-2 text-[0.95rem] text-doux tabular-nums">
          {showMacros && (
            <>
              <strong className="font-semibold text-encre">{formatInteger(macros.protein)} g de protéines</strong>
              <br />
              {formatInteger(macros.kcal)} kcal,{' '}
            </>
          )}
          <span className="whitespace-nowrap">{kitchen.methodOf(meal).time} min</span>, <span className="whitespace-nowrap">{formatPlatePrice(cents)}</span>
        </p>
        {conflicts.length > 0 && <p className="mt-2 text-sm font-semibold text-pretty text-alerte">Tu évites : {listNames(conflicts)}</p>}
        <button
          type="button"
          aria-label={`Changer ${name}`}
          onClick={onReplace}
          className="touche relative z-[1] -mb-2 -ml-2 flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold text-basilic"
        >
          <RefreshCw size={16} strokeWidth={2.6} aria-hidden="true" />
          Changer
        </button>
        <p role="status" className={notice?.warning ? 'mt-2 text-sm text-pretty text-alerte' : 'sr-only'}>
          {notice?.text}
        </p>
      </div>
    </li>
  )
}

/** Le menu, un jour par page : on glisse d'un jour à l'autre ou on touche son numéro. */
export default function Menu({ plan, kitchen, day, setDay, showMacros, onShowMacros, notice, onOpen, onReplace }) {
  const target = plan.needs && menuTarget(plan.needs, plan.slots)
  const days = Array.from({ length: plan.days }, (_, i) => dayOf(plan.start, i))
  const stripRef = useRef(null)
  const pagesRef = useRef(null)
  // Jour vers lequel la page défile toute seule : on ne lit pas les jours traversés en chemin.
  const heading = useRef(null)

  const slideTo = (next, behavior) => {
    const pages = pagesRef.current
    const left = next * pages.clientWidth
    if (Math.abs(pages.scrollLeft - left) < 2) return
    heading.current = next
    pages.scrollTo({ left, behavior })
  }
  const go = (next) => {
    slideTo(next, isCalm() || Math.abs(next - day) > 2 ? 'instant' : 'smooth')
    setDay(next)
  }

  useEffect(() => {
    slideTo(day, 'instant')
    // Le doigt a tourné le téléphone ou la fenêtre a changé de taille : on reste sur le même jour.
    const observer = new ResizeObserver(() => slideTo(Number(pagesRef.current?.dataset.day), 'instant'))
    observer.observe(pagesRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    // Jour changé d'ailleurs que d'ici : la page suit.
    if (heading.current === null && Math.round(pagesRef.current.scrollLeft / pagesRef.current.clientWidth) !== day) slideTo(day, 'instant')
    // Centre le jour choisi dans la bande, sans faire défiler la page.
    const strip = stripRef.current
    const pill = strip.children[day]
    strip.scrollTo({ left: pill.offsetLeft - (strip.clientWidth - pill.clientWidth) / 2, behavior: isCalm() ? 'instant' : 'smooth' })
  }, [day])

  const read = () => {
    const pages = pagesRef.current
    const at = pages.scrollLeft / pages.clientWidth
    if (heading.current !== null) {
      if (Math.abs(at - heading.current) < 0.02) heading.current = null
      return
    }
    const next = Math.round(at)
    if (next !== day && next >= 0 && next < plan.days) setDay(next)
  }

  return (
    <>
      <div
        ref={stripRef}
        role="group"
        aria-label="Jours"
        className={`sans-barre relative -mx-5 flex gap-1 overflow-x-auto px-4 pt-3 pb-1 ${plan.days === 1 ? 'hidden' : ''}`}
      >
        {days.map(({ title, short, number }, d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === day}
            aria-label={title}
            onClick={() => go(d)}
            className={`touche flex w-12 shrink-0 flex-col items-center justify-center transition-colors ${short ? 'h-15 rounded-2xl' : 'h-12 rounded-full'} ${d === day ? 'bg-encre text-white' : 'text-doux'}`}
          >
            {short && <span className="text-xs">{short}</span>}
            <span className="font-display text-lg leading-tight font-bold tabular-nums">{number}</span>
          </button>
        ))}
      </div>

      <div
        ref={pagesRef}
        data-day={day}
        onScroll={read}
        onTouchStart={() => (heading.current = null)}
        onWheel={() => (heading.current = null)}
        className="sans-barre -mx-5 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {days.map(({ title }, d) => (
          <section
            key={d}
            aria-label={title}
            inert={d !== day}
            style={{ viewTimeline: '--jour inline' }}
            className="w-full shrink-0 snap-center snap-always overflow-x-clip px-5 pb-8"
          >
            {/* Les jours voisins sont prêts avant le geste, les autres attendent leur tour. */}
            {Math.abs(d - day) <= 1 && (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-2 lg:pb-3">
                  <h2 className="font-display text-3xl font-extrabold">{title}</h2>
                  {target && <DayTotal macros={dayMacros(plan.meals, d, kitchen)} target={target} />}
                </div>
                <ul className="lg:grid lg:grid-cols-2 lg:gap-x-12">
                  {plan.meals.map(
                    (meal, index) =>
                      meal.day === d && (
                        <Meal
                          key={index}
                          id={`repas-${index}`}
                          meal={meal}
                          kitchen={kitchen}
                          showMacros={showMacros || target !== null}
                          notice={notice?.index === index ? notice : null}
                          onOpen={() => onOpen(index)}
                          onReplace={() => onReplace(index)}
                        />
                      ),
                  )}
                </ul>
              </>
            )}
          </section>
        ))}
      </div>

      {!target && (
        <div className="border-t border-trait py-1">
          <Switch checked={showMacros} onChange={onShowMacros}>
            Afficher protéines et calories
          </Switch>
        </div>
      )}
    </>
  )
}

/** Ce que la journée apporte, face à l'objectif du coach. */
function DayTotal({ macros, target }) {
  return (
    <p className="text-sm text-doux tabular-nums">
      <strong className="font-semibold text-encre">{formatInteger(macros.protein)} g</strong> de protéines sur {formatInteger(target.protein)},{' '}
      <span className="whitespace-nowrap">
        <strong className="font-semibold text-encre">{formatInteger(macros.kcal)}</strong> kcal sur {formatInteger(target.kcal)}
      </span>
    </p>
  )
}
