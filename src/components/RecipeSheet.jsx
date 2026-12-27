import { useEffect, useId, useRef } from 'react'
import { Heart, Minus, Plus } from 'lucide-react'
import { PORTIONS } from '../data/options.js'
import { useTaste } from '../hooks/useTaste.jsx'
import { useAwake, useTimer } from '../hooks/useTimer.jsx'
import { ingredientById, methodName, recipeOf } from '../utils/catalog.js'
import { formatInteger, formatPlatePrice, formatQty, listNames, plural } from '../utils/format.js'
import { FOCUS_RING, Rolling, StepButton, Stepper } from './Controls.jsx'
import Plate from './Plate.jsx'
import TimerPill from './TimerPill.jsx'

/** Un des deux réglages de l'assiette : « − 40 + ». */
function Dial({ label, value, unit, less, more }) {
  return (
    <div className="min-w-[9.4rem] flex-1">
      <div className="flex items-center justify-between">
        <StepButton label={`Moins de ${label}`} icon={Minus} atLimit={!less} onClick={less} />
        <output className="font-display text-2xl leading-none font-bold">
          <span className="sr-only">
            {value} {unit}
          </span>
          <Rolling text={formatInteger(value)} />
        </output>
        <StepButton label={`Plus de ${label}`} icon={Plus} atLimit={!more} onClick={more} />
      </div>
      <p aria-hidden="true" className="mt-1 text-center text-sm text-doux">
        {unit}
      </p>
    </div>
  )
}

const DURATION = /(\d+)(?: à (\d+))? min(?: (\d+))?(?!\w)/

/** Une étape, dont la durée lance un minuteur quand on la touche. */
function Step({ text, label }) {
  const { start } = useTimer()
  const match = text.match(DURATION)
  if (!match) return text
  const [words, from, to, extra] = match
  return (
    <>
      {text.slice(0, match.index)}
      <button
        type="button"
        aria-label={`Lancer un minuteur de ${words}`}
        onClick={() => start(Number(to ?? from) * 60 + Number(extra ?? 0), label)}
        className="-my-2 rounded py-2 font-semibold whitespace-nowrap text-basilic underline decoration-basilic/40 decoration-2 underline-offset-4"
      >
        {words}
      </button>
      {text.slice(match.index + words.length)}
    </>
  )
}

/**
 * Un plat en grand : son assiette réglable, les quantités et les étapes.
 * `meal` suffit (recette et réglages) ; `context` dit quand il est prévu, `children` ce qu'on peut en faire,
 * `onBan` ce qui se passe quand on l'écarte pour de bon.
 */
export default function RecipeSheet({ meal, context, note, kitchen, onChange, onBan, children }) {
  const { favorites, banned, toggleFavorite, toggleBanned } = useTaste()
  const isFavorite = favorites.includes(meal.recipeId)
  const methodGroup = useId()
  const top = useRef(null)
  const shownId = useRef(meal.recipeId)
  useAwake()
  // Plat remplacé : on remonte voir la nouvelle assiette.
  useEffect(() => {
    if (shownId.current === meal.recipeId) return
    shownId.current = meal.recipeId
    top.current.scrollIntoView({ block: 'end' })
  }, [meal.recipeId])

  const recipe = recipeOf(meal.recipeId)
  const methods = kitchen.methodsOf(meal.recipeId)
  const method = kitchen.methodOf(meal)
  const { lines, macros, cents } = kitchen.plateOf(meal)
  const isShared = meal.portions > 1
  const all = kitchen.linesOf(meal)
  const namesOf = (ids) => listNames(ids.map((id) => ingredientById.get(id).name))
  const without = kitchen.withoutOf(meal.recipeId)
  const conflicts = kitchen.conflictsOf(meal.recipeId)
  const move = (key, way) => {
    const next = kitchen.step(meal, key, way)
    return next && (() => onChange(next))
  }

  return (
    <div>
      <div ref={top} className="-mt-3 -mr-14 -mb-6 ml-[24%] sm:ml-[45%]">
        <Plate key={meal.recipeId} recipeId={meal.recipeId} layers={kitchen.layersOf(meal.recipeId)} className="w-full animate-roule" />
      </div>
      <h2 className="relative font-display text-[2rem] leading-[1.04] font-extrabold text-balance">{recipe.name}</h2>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="flex flex-wrap gap-x-4 text-doux">
          {context && <span>{context}</span>}
          <span>{method.time} min</span>
          <span>{formatPlatePrice(cents)}</span>
        </p>
        <button
          type="button"
          aria-label="Favori"
          aria-pressed={isFavorite}
          onClick={() => toggleFavorite(meal.recipeId)}
          className="touche -mr-2.5 flex size-12 shrink-0 items-center justify-center rounded-full text-basilic"
        >
          <Heart key={isFavorite} size={25} strokeWidth={2.2} aria-hidden="true" className={isFavorite ? 'animate-bat fill-basilic' : ''} />
        </button>
      </div>
      {conflicts.length > 0 && <p className="mt-2 font-semibold text-alerte">Ce plat contient ce que tu évites : {namesOf(conflicts)}.</p>}
      {without.length > 0 && <p className="mt-2 text-basilic">Adapté à tes goûts : sans {namesOf(without)}.</p>}
      {note && <p className="mt-2 text-pretty text-doux">{note}</p>}

      <section aria-label="Ton assiette" className="mt-6 flex flex-wrap gap-x-4 gap-y-5 border-y border-trait py-4">
        {kitchen.hasMain(meal.recipeId) && (
          <Dial label="protéines" value={Math.round(macros.protein)} unit="g de protéines" less={move('protein', -1)} more={move('protein', 1)} />
        )}
        <Dial label="calories" value={Math.round(macros.kcal)} unit="kcal" less={move('kcal', -1)} more={move('kcal', 1)} />
      </section>
      <p className="mt-2.5 text-sm text-pretty text-doux">
        {!kitchen.hasMain(meal.recipeId) && `${formatInteger(macros.protein)} g de protéines, `}
        {formatInteger(macros.carbs)} g de glucides et {formatInteger(macros.fat)} g de lipides. Change un chiffre, les quantités suivent.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="font-display text-xl font-bold">Ingrédients</h3>
        <Stepper
          value={meal.portions}
          limits={PORTIONS}
          less="Une personne de moins"
          more="Une personne de plus"
          onChange={(portions) => onChange({ portions })}
        >
          {plural(meal.portions, 'personne')}
        </Stepper>
      </div>
      {/* Une colonne pour son assiette ; une deuxième, pour la casserole, s'il y a du monde à table. */}
      <table className="mt-1 w-full">
        <thead className={isShared ? 'text-sm text-doux' : 'sr-only'}>
          <tr>
            <th scope="col">
              <span className="sr-only">Ingrédient</span>
            </th>
            <th scope="col" className="pt-2 text-right font-medium">
              Ton assiette
            </th>
            {isShared && (
              <th scope="col" className="pt-2 pl-4 text-right font-medium">
                En tout
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {lines.map(({ id, qty }, i) => {
            const { name, unit } = ingredientById.get(id)
            return (
              <tr key={id} className="border-b border-trait last:border-0">
                <th scope="row" className="py-2.5 text-left font-normal">
                  {name}
                </th>
                <td className={`py-2.5 pl-3 text-right whitespace-nowrap tabular-nums ${isShared ? 'text-doux' : 'font-semibold'}`}>{formatQty(qty, unit)}</td>
                {isShared && <td className="py-2.5 pl-4 text-right font-semibold whitespace-nowrap tabular-nums">{formatQty(all[i].qty, unit)}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>

      <h3 className="mt-8 mb-3 font-display text-xl font-bold">Préparation</h3>
      {methods.length > 1 && (
        <div role="radiogroup" aria-label="Façon de cuisiner" className="mb-5 flex flex-wrap gap-2">
          {methods.map((m) => (
            <label key={m.key} className="touche relative">
              <input type="radio" name={methodGroup} checked={m.key === method.key} onChange={() => onChange({ method: m.key })} className="peer sr-only" />
              <span className={`flex min-h-11 items-center gap-2 rounded-full bg-creux px-4 font-medium transition-colors peer-checked:bg-basilic peer-checked:text-white ${FOCUS_RING}`}>
                {methodName(m)}
                <span className="text-sm tabular-nums opacity-80">{m.time} min</span>
              </span>
            </label>
          ))}
        </div>
      )}
      <ol key={`${meal.recipeId} ${method.key}`} className="flex animate-apparait flex-col gap-5">
        {kitchen.stepsOf(method).map((step, i) => (
          <li key={step} className="flex gap-4">
            <span aria-hidden="true" className="w-5 shrink-0 font-display text-2xl leading-none font-bold text-basilic">
              {i + 1}
            </span>
            <span className="text-pretty">
              <Step text={step} label={recipe.name} />
            </span>
          </li>
        ))}
      </ol>

      {children && <div className="mt-9 flex flex-col gap-2">{children}</div>}
      {!recipe.isImprovised && (
        <div className="mt-3 text-center">
          {banned.includes(meal.recipeId) ? (
            <p className="text-doux">
              Écarté de tes menus.{' '}
              <button type="button" onClick={() => toggleBanned(meal.recipeId)} className="min-h-12 px-1 font-semibold text-basilic">
                Le remettre
              </button>
            </p>
          ) : (
            <button
              type="button"
              onClick={() => {
                toggleBanned(meal.recipeId)
                onBan?.()
              }}
              className="min-h-12 rounded-lg px-4 font-semibold text-doux"
            >
              Ne plus me proposer ce plat
            </button>
          )}
        </div>
      )}
      <TimerPill className="sticky bottom-0 mt-4" />
    </div>
  )
}
