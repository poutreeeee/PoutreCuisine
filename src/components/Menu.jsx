import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotionConfig } from 'motion/react'
import { Clock, RefreshCw } from 'lucide-react'
import { slotOf } from '../data/options.js'
import { methodName, recipeById, sumMacros } from '../utils/catalog.js'
import { menuTarget } from '../utils/coach.js'
import { formatInteger, formatSize } from '../utils/format.js'
import { dayMacros } from '../utils/planner.js'
import { MACRO_LOOK } from './Bilan.jsx'
import { glide, ProgressBar, Ring, snap, Switch } from './Controls.jsx'
import { SLOT_LOOK } from './icons.jsx'
import Plate from './Plate.jsx'
import Price from './Price.jsx'

const plateRoll = {
  enter: { x: 130, rotate: 170, opacity: 0 },
  rest: { x: 0, rotate: 0, opacity: 1, transition: { type: 'spring', stiffness: 130, damping: 17 } },
  leave: { x: -150, rotate: -170, opacity: 0, transition: { duration: 0.32, ease: 'easeIn' } },
}

function MealCard({ id, meal, kitchen, isCoach, showMacros, notice, order, onOpen, onReplace }) {
  const recipe = recipeById.get(meal.recipeId)
  const { icon: Icon, text } = SLOT_LOOK[meal.slot]
  const { cents, macros, layers } = kitchen.plateOf(meal.recipeId, meal.size)
  const method = kitchen.methodOf(meal)
  const [turns, setTurns] = useState(0)

  return (
    <motion.li
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...glide, delay: order * 0.07 }}
      whileTap={{ scale: 0.985 }}
      className="relative overflow-hidden rounded-3xl bg-white"
    >
      <div className="flex items-center gap-4 p-3">
        <div className="relative size-28 shrink-0 sm:size-32 xl:size-28">
          <AnimatePresence initial={false}>
            <motion.div key={meal.recipeId} variants={plateRoll} initial="enter" animate="rest" exit="leave" className="absolute inset-0">
              <Plate recipeId={meal.recipeId} layers={layers} drop delay={0.12 + order * 0.08} className="w-full" />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="min-w-0 flex-1 py-1 pr-1">
          {/* Seul le texte réapparaît : « Remplacer » reste en place et garde le focus. */}
          <motion.div key={meal.recipeId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          <p className={`flex items-center gap-1.5 text-sm font-semibold ${text}`}>
            <Icon size={16} strokeWidth={2.5} aria-hidden="true" />
            {slotOf(meal.slot).name}
          </p>
          <h3 className="mt-0.5 font-display text-lg leading-snug font-bold text-balance">
            {/* Toute la carte ouvre la recette ; « Remplacer » est posé par-dessus. */}
            <button id={id} type="button" onClick={onOpen} className="text-left outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-basilic">
              {recipe.name}
            </button>
          </h3>
          <p className="mt-1 flex flex-wrap gap-x-2.5 text-sm text-doux">
            <span className="flex items-center gap-1">
              <Clock size={14} aria-hidden="true" />
              {method.time} min
            </span>
            <span>{isCoach ? formatSize(meal.size) : methodName(method)}</span>
          </p>
          {(isCoach || showMacros) && (
            <p className="mt-0.5 text-sm tabular-nums">
              <strong>{formatInteger(macros.kcal)} kcal</strong>, {formatInteger(macros.protein)} g de protéines
            </p>
          )}
          </motion.div>
          <div className="mt-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Price cents={cents} />
              {!isCoach && <span className="text-xs text-doux">la portion</span>}
            </span>
            <motion.button
              type="button"
              aria-label={`Remplacer ${recipe.name}`}
              whileTap={{ scale: 0.85 }}
              transition={snap}
              onClick={() => {
                setTurns(turns + 1)
                onReplace()
              }}
              className="relative z-[1] flex size-11 items-center justify-center rounded-full bg-basilic-clair text-basilic"
            >
              <motion.span aria-hidden="true" animate={{ rotate: turns * 180 }} transition={glide}>
                <RefreshCw size={19} strokeWidth={2.4} />
              </motion.span>
            </motion.button>
          </div>
        </div>
      </div>
      <p role="status" className={notice?.warning ? 'px-4 pb-3 text-sm text-alerte' : 'sr-only'}>
        {notice?.text}
      </p>
    </motion.li>
  )
}

/** Ce que la journée apporte, face à l'objectif du coach. */
function DayBalance({ macros, target }) {
  const percent = (macros.kcal / target.kcal) * 100
  return (
    <section aria-label="Apports du jour" className="mb-3 flex items-center gap-3.5 rounded-3xl bg-white p-4 sm:gap-6">
      <Ring percent={percent} size={104} width={11}>
        <span className="block text-center font-display text-2xl leading-none font-extrabold tabular-nums">
          {formatInteger(macros.kcal)}
          <span className="block pt-1 text-xs font-medium text-doux">/ {formatInteger(target.kcal)} kcal</span>
        </span>
      </Ring>
      <dl className="flex min-w-0 flex-1 flex-col gap-2.5">
        {MACRO_LOOK.map(({ key, name, color }) => {
          const share = (macros[key] / target[key]) * 100
          return (
            <div key={key}>
              <div className="mb-1 flex justify-between gap-1 text-sm">
                <dt>{name}</dt>
                <dd className="whitespace-nowrap text-doux tabular-nums">
                  <strong className="text-encre">{formatInteger(macros[key])}</strong>/{formatInteger(target[key])} g
                </dd>
              </div>
              <ProgressBar label={name} percent={share} valueText={`${formatInteger(macros[key])} sur ${formatInteger(target[key])} grammes`} color={color} className="h-2" />
            </div>
          )
        })}
      </dl>
    </section>
  )
}

/** Moyenne par jour, quand on affiche les macros sans le coach. */
function PlainMacros({ meals, days, kitchen, show, onShow }) {
  const average = sumMacros(meals.map((m) => ({ macros: kitchen.plateOf(m.recipeId, m.size).macros, times: 1 / days })))
  return (
    <section aria-label="Nutrition" className="mt-3 rounded-2xl bg-white px-4 py-1.5">
      <Switch checked={show} onChange={onShow}>
        Afficher les macros
      </Switch>
      {show && (
        <p className="border-t border-trait py-3 text-pretty tabular-nums">
          En moyenne par jour et par personne : <strong>{formatInteger(average.kcal)} kcal</strong>, {formatInteger(average.protein)} g de
          protéines, {formatInteger(average.carbs)} g de glucides et {formatInteger(average.fat)} g de lipides.
        </p>
      )}
    </section>
  )
}

const page = {
  enter: (way) => ({ x: way * 70, opacity: 0 }),
  rest: { x: 0, opacity: 1 },
  leave: (way) => ({ x: way * -70, opacity: 0, transition: { duration: 0.14 } }),
}

/** Le menu, un jour à la fois : on glisse d'un jour à l'autre ou on touche son numéro. */
export default function Menu({ plan, kitchen, day, setDay, showMacros, onShowMacros, notice, onOpen, onReplace }) {
  const target = plan.needs && menuTarget(plan.needs, plan.slots)
  const days = Array.from({ length: plan.days }, (_, i) => i)
  const stripRef = useRef(null)
  // Un glissement ne doit pas aussi ouvrir la recette sous le doigt.
  const swiped = useRef(false)
  const [way, setWay] = useState(1)
  const still = useReducedMotionConfig()

  const go = (next) => {
    if (next < 0 || next >= plan.days || next === day) return
    setWay(next > day ? 1 : -1)
    setDay(next)
  }

  useEffect(() => {
    // Centre le jour choisi dans la bande, sans faire défiler la page.
    const strip = stripRef.current
    const pill = strip.children[day]
    strip.scrollTo({ left: pill.offsetLeft - (strip.clientWidth - pill.clientWidth) / 2, behavior: still ? 'auto' : 'smooth' })
  }, [day, still])

  const today = plan.meals.map((meal, index) => ({ meal, index })).filter(({ meal }) => meal.day === day)

  return (
    <>
      <div
        ref={stripRef}
        role="group"
        aria-label="Jours"
        className="sans-barre relative -mx-5 mb-3 flex gap-2 overflow-x-auto px-5 py-1 lg:mx-0 lg:flex-wrap lg:px-0"
      >
        {days.map((d) => {
          const on = d === day
          const percent = target ? (dayMacros(plan.meals, d, kitchen).kcal / target.kcal) * 100 : null
          return (
            <motion.button
              key={d}
              type="button"
              aria-pressed={on}
              aria-label={`Jour ${d + 1}`}
              onClick={() => go(d)}
              whileTap={{ scale: 0.9 }}
              transition={snap}
              className={`relative flex h-14 min-w-14 shrink-0 items-center justify-center rounded-2xl font-display font-bold ${on ? 'text-white' : 'bg-white text-encre'}`}
            >
              {on && <motion.span layoutId="jour" transition={glide} className="absolute inset-0 bg-basilic" style={{ borderRadius: 16 }} />}
              {percent === null ? (
                <span className="relative">J{d + 1}</span>
              ) : (
                <Ring percent={percent} size={42} width={4} color={on ? 'var(--color-etiquette)' : 'var(--color-basilic)'} track={on ? 'rgb(255 255 255 / 0.25)' : 'var(--color-trait)'}>
                  <span className="text-sm">J{d + 1}</span>
                </Ring>
              )}
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false} custom={way}>
        <motion.div
          key={day}
          custom={way}
          variants={page}
          initial="enter"
          animate="rest"
          exit="leave"
          transition={glide}
          drag={plan.days > 1 ? 'x' : false}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragStart={() => (swiped.current = true)}
          onDragEnd={(_, { offset, velocity }) => {
            // Le clic qui suit le relâchement arrive juste avant.
            setTimeout(() => (swiped.current = false))
            if (offset.x < -70 || velocity.x < -500) go(day + 1)
            else if (offset.x > 70 || velocity.x > 500) go(day - 1)
          }}
          onClickCapture={(event) => {
            if (!swiped.current) return
            event.stopPropagation()
            event.preventDefault()
          }}
        >
          <h2 className="sr-only">Jour {day + 1}</h2>
          {target && <DayBalance macros={dayMacros(plan.meals, day, kitchen)} target={target} />}
          <ul className="grid items-start gap-3 xl:grid-cols-2">
            {today.map(({ meal, index }, order) => (
              <MealCard
                key={index}
                id={`repas-${index}`}
                meal={meal}
                order={order}
                kitchen={kitchen}
                isCoach={target !== null}
                showMacros={showMacros}
                notice={notice?.index === index ? notice : null}
                onOpen={() => onOpen(index)}
                onReplace={() => onReplace(index)}
              />
            ))}
          </ul>
        </motion.div>
      </AnimatePresence>
      {!target && <PlainMacros meals={plan.meals} days={plan.days} kitchen={kitchen} show={showMacros} onShow={onShowMacros} />}
    </>
  )
}
