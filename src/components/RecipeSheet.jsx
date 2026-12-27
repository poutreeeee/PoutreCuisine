import { useEffect, useId, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, RefreshCw } from 'lucide-react'
import { PORTIONS, SIZE, slotOf } from '../data/options.js'
import { ingredientById, methodName, recipeById } from '../utils/catalog.js'
import { formatInteger, formatQty, formatSize, plural } from '../utils/format.js'
import { MACRO_LOOK } from './Bilan.jsx'
import { glide, snap, Stepper } from './Controls.jsx'
import Plate from './Plate.jsx'
import Price from './Price.jsx'

const lower = (name) => name.charAt(0).toLowerCase() + name.slice(1)

/** La recette en grand : façons de cuisiner, quantités et étapes. */
export default function RecipeSheet({ meal, plan, kitchen, notice, onChange, onReplace }) {
  const methodGroup = useId()
  const top = useRef(null)
  // Plat remplacé : on remonte voir la nouvelle assiette.
  useEffect(() => {
    top.current.scrollIntoView({ block: 'end' })
  }, [meal.recipeId])
  const recipe = recipeById.get(meal.recipeId)
  const methods = kitchen.methodsOf(meal.recipeId)
  const method = kitchen.methodOf(meal)
  const { cents, macros } = kitchen.plateOf(meal.recipeId, meal.size)
  const without = kitchen.withoutOf(meal.recipeId).map((id) => lower(ingredientById.get(id).name))
  const isCoach = plan.needs !== null
  const again = plan.meals.filter((m) => m !== meal && m.recipeId === meal.recipeId).map((m) => m.day + 1)

  return (
    <div key={meal.recipeId}>
      <div ref={top} className="mx-auto w-[min(72%,18rem)] pt-1">
        <Plate recipeId={meal.recipeId} drop delay={0.18} className="w-full" />
      </div>
      <h2 className="mt-5 font-display text-3xl leading-[1.08] font-extrabold text-balance">{recipe.name}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Price cents={cents} />
        <span className="text-doux">
          Jour {meal.day + 1}, {lower(slotOf(meal.slot).name)}
        </span>
        <span className="flex items-center gap-1 text-doux">
          <Clock size={16} aria-hidden="true" />
          {method.time} min
        </span>
      </div>
      {without.length > 0 && <p className="mt-2 font-medium text-basilic">Adaptée à tes goûts : sans {without.join(', ')}.</p>}
      {again.length > 0 && (
        <p className="mt-2 text-pretty text-doux">
          Aussi prévu le jour {again.join(' et ')} : cuisine-le en double si ça t'arrange.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-4 rounded-2xl bg-white py-3 text-center">
        <div>
          <dt className="text-xs text-doux">Calories</dt>
          <dd className="font-display text-lg font-bold tabular-nums">{formatInteger(macros.kcal)}</dd>
        </div>
        {MACRO_LOOK.map(({ key, name, color }) => (
          <div key={key} className="border-l border-trait">
            <dt className="flex items-center justify-center gap-1 text-xs text-doux">
              <span aria-hidden="true" className={`size-2 rounded-full ${color}`} />
              {name}
            </dt>
            <dd className="font-display text-lg font-bold tabular-nums">{formatInteger(macros[key])} g</dd>
          </div>
        ))}
      </dl>

      {isCoach && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 pl-4">
          <span className="mr-auto font-medium">Ton assiette</span>
          <Stepper value={meal.size} limits={SIZE} less="Une assiette plus petite" more="Une assiette plus grande" onChange={(size) => onChange({ size })}>
            <span className="inline-block min-w-22 text-center">{formatSize(meal.size)}</span>
          </Stepper>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 pl-4">
        <span className="mr-auto font-medium">{isCoach ? 'À table' : 'Je cuisine'}</span>
        <Stepper value={meal.portions} limits={PORTIONS} less={isCoach ? 'Une personne de moins' : 'Une portion de moins'} more={isCoach ? 'Une personne de plus' : 'Une portion de plus'} onChange={(portions) => onChange({ portions })}>
          <span className="inline-block min-w-22 text-center">{plural(meal.portions, isCoach ? 'personne' : 'portion')}</span>
        </Stepper>
      </div>

      <h3 className="mt-7 mb-2 font-display text-xl font-bold">Ingrédients</h3>
      <ul className="divide-y divide-trait rounded-2xl bg-white px-4">
        {kitchen.linesOf(meal).map(({ id, qty }) => {
          const { name, unit } = ingredientById.get(id)
          return (
            <li key={id} className="flex justify-between gap-3 py-2.5">
              <span>{name}</span>
              <span className="shrink-0 font-semibold tabular-nums">{formatQty(qty, unit)}</span>
            </li>
          )
        })}
      </ul>

      <h3 className="mt-7 mb-2 font-display text-xl font-bold">Préparation</h3>
      {methods.length > 1 && (
        <div role="radiogroup" aria-label="Façon de cuisiner" className="mb-4 flex flex-wrap gap-2">
          {methods.map((m) => {
            const on = m.key === method.key
            return (
              <motion.label key={m.key} whileTap={{ scale: 0.95 }} transition={snap} className="relative">
                <input type="radio" name={methodGroup} checked={on} onChange={() => onChange({ method: m.key })} className="peer sr-only" />
                {on && <motion.span layoutId={`${methodGroup}-choix`} transition={glide} className="absolute inset-0 bg-basilic" style={{ borderRadius: 999 }} />}
                <span
                  className={`relative flex min-h-11 items-center gap-2 rounded-full border-2 px-4 font-semibold transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic ${
                    on ? 'border-transparent text-white' : 'border-trait bg-white'
                  }`}
                >
                  {methodName(m)}
                  <span className={`text-sm font-medium tabular-nums ${on ? 'text-white/85' : 'text-doux'}`}>{m.time} min</span>
                </span>
              </motion.label>
            )
          })}
        </div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.ol key={method.key} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="flex flex-col gap-4">
          {method.steps.map((step, i) => (
            <motion.li
              key={step}
              initial={{ x: 28, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ ...glide, delay: i * 0.06 }}
              className="flex gap-3.5"
            >
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-basilic-clair font-display font-bold text-basilic">
                {i + 1}
              </span>
              <span className="pt-1 text-pretty">{step}</span>
            </motion.li>
          ))}
        </motion.ol>
      </AnimatePresence>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        transition={snap}
        onClick={onReplace}
        className="mt-8 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-basilic-clair text-lg font-bold text-basilic"
      >
        <RefreshCw size={20} aria-hidden="true" />
        Remplacer ce plat
      </motion.button>
      <p role="status" className={notice?.refused ? 'mt-3 text-sm text-alerte' : 'sr-only'}>
        {notice?.text}
      </p>
    </div>
  )
}
