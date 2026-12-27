import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ChefHat } from 'lucide-react'
import { BUDGET, EQUIPMENT, FILTERS, PEOPLE, SLOTS, STORES, slotOf, storeName } from '../data/options.js'
import { createKitchen } from '../utils/catalog.js'
import { menuTarget } from '../utils/coach.js'
import { formatEuros, formatInteger, plural } from '../utils/format.js'
import { describePlan } from '../utils/shopping.js'
import AvoidPicker from './AvoidPicker.jsx'
import { Chip, Fold, glide, Reveal, Ring, Rolling, Segmented, snap, Stepper, Switch } from './Controls.jsx'
import { ApplianceIcon } from './icons.jsx'
import MealGrid from './MealGrid.jsx'
import PantryPicker from './PantryPicker.jsx'
import RollingPlates from './RollingPlates.jsx'

const SHOWCASE = ['bowl_boulgour_poulet', 'pizza_tortilla', 'salade_nicoise', 'bol_skyr_fruits', 'saumon_brocoli', 'wraps_poulet', 'shakshuka', 'curry_pois_chiches']
const MODES = [
  { id: 'budget', name: 'Selon mon budget' },
  { id: 'coach', name: 'Avec le coach' },
]
const clampBudget = (value) => Math.min(BUDGET.max, Math.max(BUDGET.min, value))

function Field({ title, aside, children }) {
  return (
    <section aria-label={title}>
      <h2 className="flex items-baseline justify-between gap-3 pb-2.5">
        <span className="font-display text-xl font-bold">{title}</span>
        {aside && <span className="text-sm text-doux">{aside}</span>}
      </h2>
      {children}
    </section>
  )
}

function BudgetField({ budget, extrasCents, onChange }) {
  // Texte en cours de frappe : il peut être vide ou hors limites jusqu'à la validation.
  const [draft, setDraft] = useState(null)
  const text = draft ?? String(budget)

  const type = (raw) => {
    // Euros entiers : « 35,50 » compte pour 35, pas pour 3550.
    const digits = raw.split(/[.,]/)[0].replace(/\D/g, '').slice(0, 3)
    setDraft(digits)
    if (digits !== '') onChange(clampBudget(Number(digits)))
  }
  const sliderValue = Math.min(budget, BUDGET.sliderMax)
  const fill = ((sliderValue - BUDGET.min) / (BUDGET.sliderMax - BUDGET.min)) * 100

  return (
    <Field title="Budget total">
      <label className="flex items-center justify-center rounded-2xl bg-etiquette px-4 py-3 font-display font-extrabold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-basilic">
        <span className="sr-only">Budget en euros</span>
        <span className="relative">
          {/* Les chiffres roulent, sauf pendant la frappe où le champ reprend sa place. */}
          <span className={`block text-7xl leading-[1.1] ${draft === null ? '' : 'invisible'}`}>
            <Rolling text={text || '0'} />
          </span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            value={text}
            onChange={(e) => type(e.target.value)}
            onFocus={(e) => {
              setDraft(String(budget))
              const field = e.target
              requestAnimationFrame(() => field.select())
            }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              e.currentTarget.blur()
            }}
            className={`absolute inset-y-0 -inset-x-6 bg-transparent text-center text-7xl leading-none tabular-nums outline-none ${draft === null ? 'opacity-0' : ''}`}
          />
        </span>
        <span aria-hidden="true" className="self-start pt-1 pl-1 text-4xl">
          €
        </span>
      </label>
      <input
        type="range"
        aria-label="Budget en euros, curseur"
        min={BUDGET.min}
        max={BUDGET.sliderMax}
        value={sliderValue}
        aria-valuetext={`${budget} €`}
        onChange={(e) => {
          setDraft(null)
          onChange(Number(e.target.value))
        }}
        style={{ '--fill': `${fill}%` }}
        className="slider mt-2 w-full rounded-lg"
      />
      <div aria-hidden="true" className="flex justify-between text-sm text-doux">
        <span>{BUDGET.min} €</span>
        <span>{BUDGET.sliderMax} €</span>
      </div>
      {extrasCents > 0 && (
        <p className="mt-2 text-sm text-doux">Ce budget paie aussi tes articles hors repas : {formatEuros(extrasCents)}.</p>
      )}
    </Field>
  )
}

function CoachCard({ needs, slots, onOpen, onWholeDay }) {
  if (!needs) {
    return (
      <div className="rounded-3xl bg-foret p-5 text-white sur-foret">
        <h2 className="font-display text-2xl leading-tight font-extrabold text-balance">Ton coach compose le menu à ta mesure</h2>
        <p className="mt-2 text-pretty text-white/85">
          Donne ta taille, ton poids et ton objectif&nbsp;: il calcule ce qu'il te faut et règle chaque assiette.
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={snap}
          onClick={onOpen}
          className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-etiquette text-lg font-bold text-encre"
        >
          Faire mon bilan
          <ArrowRight size={20} aria-hidden="true" />
        </motion.button>
      </div>
    )
  }
  const { covered } = menuTarget(needs, slots)
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-foret p-4 text-white sur-foret">
      <Ring percent={covered * 100} size={84} width={9} color="var(--color-etiquette)" track="rgb(255 255 255 / 0.16)">
        <span className="block text-center font-display leading-none font-extrabold">
          {formatInteger(needs.kcal)}
          <span className="block pt-0.5 text-xs font-medium">kcal</span>
        </span>
      </Ring>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{needs.protein} g de protéines par jour</p>
        <p className="mt-0.5 text-sm text-pretty text-white/85">
          {covered > 0.99
            ? 'Tes repas choisis couvrent toute la journée.'
            : `Tes repas choisis en couvrent ${Math.round(covered * 100)}\u00a0%, le reste se mange à côté.`}
        </p>
        <div className="-mb-1 flex flex-wrap gap-x-5">
          {covered <= 0.99 && (
            <button type="button" onClick={onWholeDay} className="min-h-11 font-semibold text-etiquette underline underline-offset-4">
              Prévoir toute la journée
            </button>
          )}
          <button type="button" onClick={onOpen} className="min-h-11 font-semibold text-etiquette underline underline-offset-4">
            Refaire mon bilan
          </button>
        </div>
      </div>
    </div>
  )
}

/** Accueil : tous les choix, puis « Composer ». */
export default function Home({
  prefs,
  setPrefs,
  plan,
  needs,
  extrasCents,
  pantry,
  animated,
  onAnimated,
  deviceIsCalm,
  onStock,
  onBilan,
  onGenerate,
  onResume,
}) {
  const update = (changes) => setPrefs((current) => ({ ...current, ...changes }))
  const toggleIn = (key, id) =>
    setPrefs((current) => ({ ...current, [key]: current[key].includes(id) ? current[key].filter((x) => x !== id) : [...current[key], id] }))

  const isCoach = prefs.mode === 'coach'
  // Le coach règle lui-même les protéines.
  const filters = isCoach ? prefs.filters.filter((f) => f !== 'proteine') : prefs.filters
  const { storeId, avoid, equipment, slots } = prefs
  const pools = useMemo(() => {
    const kitchen = createKitchen({ storeId, avoid, equipment })
    const kinds = [...new Set(slots.map((id) => slotOf(id).kind))]
    return Object.fromEntries(kinds.map((kind) => [kind, kitchen.pool(kind, filters).length]))
  }, [storeId, avoid, equipment, slots, filters.join()])
  const recipeCount = Object.values(pools).reduce((sum, n) => sum + n, 0)
  const emptySlot = SLOTS.find((s) => slots.includes(s.id) && pools[s.kind] === 0)
  const mealCount = prefs.days * slots.length

  const submit = (event) => {
    event.preventDefault()
    if (isCoach && !needs) onBilan()
    else if (!emptySlot) onGenerate()
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-6xl lg:grid lg:grid-cols-[5fr_7fr] lg:gap-10 lg:px-8">
      <header className="sur-foret relative overflow-hidden rounded-b-[2rem] bg-foret px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 text-white lg:sticky lg:top-6 lg:my-6 lg:flex lg:h-[calc(100dvh-3rem)] lg:flex-col lg:rounded-[2rem] lg:p-8">
        <p className="relative flex items-center gap-2 font-display font-bold text-etiquette">
          <ChefHat size={22} aria-hidden="true" />
          PoutreCuisine
        </p>
        <RollingPlates
          recipeIds={SHOWCASE}
          className="absolute! top-3 -right-20 w-56 sm:right-4 lg:relative! lg:inset-auto lg:m-auto lg:w-[min(100%,44dvh)]"
        />
        <h1 className="relative mt-5 max-w-[5.2em] font-display text-[2.35rem] leading-[1.04] font-extrabold tracking-tight lg:mt-0 lg:max-w-none lg:text-5xl lg:text-balance">
          On mange quoi cette semaine&nbsp;?
        </h1>
        <div className="relative mt-9">
          <Segmented dark label="Façon de composer" options={MODES} value={prefs.mode} onChange={(mode) => update({ mode })} className="grid-cols-2" />
        </div>
      </header>

      <div className="flex min-w-0 flex-col px-5 lg:px-0 lg:pt-6">
        {plan && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            transition={snap}
            onClick={onResume}
            className="mt-5 flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-basilic-clair px-4 py-2.5 text-left font-medium text-basilic lg:mt-0"
          >
            <span>
              Reprendre mon plan : {describePlan(plan)} chez {storeName(plan.storeId)}
            </span>
            <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
          </motion.button>
        )}

        <div className="mt-6 flex flex-col gap-8 pb-8">
          <Reveal open={isCoach}>
            <CoachCard needs={needs} slots={slots} onOpen={onBilan} onWholeDay={() => update({ slots: SLOTS.map((s) => s.id) })} />
          </Reveal>

          <Field title="Jours et repas" aside={`${mealCount} repas en tout`}>
            <MealGrid days={prefs.days} slots={slots} onChange={update} />
          </Field>

          <BudgetField budget={prefs.budget} extrasCents={extrasCents} onChange={(budget) => update({ budget })} />

          <Field title="Personnes à table">
            <div className="flex items-center justify-between rounded-2xl bg-white p-2">
              <Stepper
                value={prefs.people}
                limits={PEOPLE}
                less="Une personne de moins"
                more="Une personne de plus"
                onChange={(people) => update({ people })}
              >
                <span className="text-xl">{plural(prefs.people, 'personne')}</span>
              </Stepper>
            </div>
            {isCoach && prefs.people > 1 && (
              <p className="mt-2 text-sm text-pretty text-doux">Le coach règle ton assiette. Les autres reçoivent une portion ordinaire.</p>
            )}
          </Field>

          <Field title="Magasin">
            <Segmented
              label="Magasin"
              options={STORES}
              value={prefs.storeId}
              onChange={(id) => update({ storeId: id })}
              className="grid-cols-2 sm:grid-cols-4"
            />
          </Field>

          <Field title="Pour cuisiner, j'ai">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EQUIPMENT.map(({ id, name }) => {
                const on = equipment.includes(id)
                return (
                  <motion.label key={id} whileTap={{ scale: 0.95 }} transition={snap} className="relative">
                    <input type="checkbox" checked={on} onChange={() => toggleIn('equipment', id)} className="peer sr-only" />
                    <span
                      className={`flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl font-semibold transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic ${
                        on ? 'bg-basilic text-white' : 'bg-white text-doux'
                      }`}
                    >
                      <ApplianceIcon id={id} on={on} />
                      {name}
                    </span>
                  </motion.label>
                )
              })}
            </div>
            {equipment.length === 0 && <p className="mt-2 text-sm text-doux">Sans rien pour cuire : salades, wraps, bols et tartines.</p>}
          </Field>

          <Field title="Mes goûts" aside="Facultatif">
            <div className="rounded-2xl bg-white p-4">
              <div className="flex flex-wrap gap-2">
                {FILTERS.filter((f) => !isCoach || f.id !== 'proteine').map((filter) => (
                  <Chip key={filter.id} checked={prefs.filters.includes(filter.id)} onChange={() => toggleIn('filters', filter.id)}>
                    {filter.name}
                  </Chip>
                ))}
              </div>
              <h3 className="mt-5 mb-2 font-medium">Ce que je n'aime pas</h3>
              <AvoidPicker avoid={avoid} count={recipeCount} onChange={(next) => update({ avoid: next })} />
            </div>
          </Field>

          <Fold title="Déjà chez moi" aside={pantry.length > 0 ? plural(pantry.length, 'ingrédient') : 'Facultatif'}>
            <PantryPicker pantry={pantry} onToggle={onStock} />
          </Fold>

          <div className="-mt-5 rounded-2xl bg-white px-4 py-1.5">
            <Switch checked={animated} onChange={onAnimated}>
              <span>
                Animations
                {deviceIsCalm && <span className="block text-sm font-normal text-doux">Ton appareil demande de les limiter.</span>}
              </span>
            </Switch>
          </div>
        </div>

        <div className="sticky bottom-0 z-10 -mx-5 mt-auto border-t border-trait bg-fond px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:mx-0 lg:px-0">
          <AnimatePresence initial={false}>
            {emptySlot && (
              <motion.p
                role="alert"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={glide}
                className="overflow-hidden text-sm font-medium text-pretty text-alerte"
              >
                <span className="block pb-2">
                  Plus aucune recette pour le repas « {emptySlot.short} ». Retire un filtre, un aliment à éviter, ou ajoute un
                  appareil.
                </span>
              </motion.p>
            )}
          </AnimatePresence>
          <motion.button
            type="submit"
            aria-disabled={Boolean(emptySlot)}
            whileTap={emptySlot ? undefined : { scale: 0.97 }}
            transition={snap}
            className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-bold ${emptySlot ? 'bg-trait text-doux' : 'bg-basilic text-white'}`}
          >
            {isCoach && !needs ? (
              'Commencer par mon bilan'
            ) : (
              <>
                <span className="sr-only">Composer mes {mealCount} repas</span>
                <span aria-hidden="true" className="inline-flex items-center gap-1.5">
                  Composer mes <Rolling text={String(mealCount)} /> repas
                </span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </form>
  )
}
