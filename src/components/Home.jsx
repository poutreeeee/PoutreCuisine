import { useMemo, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { BUDGET, DAYS, EQUIPMENT, FAMILIES, FILTERS, PEOPLE, SLOTS, STARTS, STORES, slotOf, storeName } from '../data/options.js'
import { useTaste } from '../hooks/useTaste.jsx'
import { createKitchen, ingredientById, recipeOf, recipes } from '../utils/catalog.js'
import { menuTarget } from '../utils/coach.js'
import { isOver, nextMeal } from '../utils/dates.js'
import { formatEuros, formatInteger, plural } from '../utils/format.js'
import { describePlan } from '../utils/shopping.js'
import { Chip, FOCUS_RING, Rolling, Row, Segmented, Stepper, Switch } from './Controls.jsx'
import IngredientPicker from './IngredientPicker.jsx'
import Plate from './Plate.jsx'

const SHOWCASE = ['bowl_boulgour_poulet', 'pizza_tortilla', 'salade_nicoise', 'saumon_brocoli', 'shakshuka', 'curry_pois_chiches', 'poke_thon']
const MODES = [
  { id: 'budget', name: 'Mon budget' },
  { id: 'coach', name: 'Avec le coach' },
]
const dayNumbers = Array.from({ length: DAYS.max }, (_, i) => i + 1)
const clampBudget = (value) => Math.min(BUDGET.max, Math.max(BUDGET.min, value))
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1)
const listOf = (names) => names.map((name, i) => (i === 0 ? name : lower(name))).join(', ')
const avoidName = (id) => (FAMILIES.find((f) => f.id === id) ?? ingredientById.get(id)).name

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
    <section aria-label="Budget" className="pb-4">
      <div className="flex items-center justify-between gap-4">
        <span className="font-medium">Budget</span>
        <label className="flex items-center rounded-lg bg-etiquette px-3 font-display text-[2.6rem] leading-none font-extrabold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-basilic">
          <span className="sr-only">Budget en euros</span>
          <span className="relative">
            {/* Les chiffres roulent, sauf pendant la frappe où le champ reprend sa place. */}
            <span className={draft === null ? '' : 'invisible'}>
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
              className={`absolute inset-y-0 -right-1 -left-3 bg-transparent text-right leading-none tabular-nums outline-none ${draft === null ? 'opacity-0' : ''}`}
            />
          </span>
          <span aria-hidden="true" className="pl-0.5 text-2xl">
            €
          </span>
        </label>
      </div>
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
        className="slider mt-1 w-full rounded-lg"
      />
      {extrasCents > 0 && <p className="text-sm text-doux">Il paie aussi tes articles hors repas : {formatEuros(extrasCents)}.</p>}
    </section>
  )
}

/** Combien de jours, à partir de quand, et quels repas chaque jour. */
function MealsField({ days, startOn, slots, onChange }) {
  const toggle = (id) => {
    const next = slots.includes(id) ? slots.filter((s) => s !== id) : [...slots, id]
    // Il faut au moins un repas par jour.
    if (next.length > 0) onChange({ slots: SLOTS.map((s) => s.id).filter((s) => next.includes(s)) })
  }
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-doux">Combien de jours ?</legend>
        <div className="grid grid-cols-7 gap-y-1">
          {dayNumbers.map((n) => (
            <label key={n} className="touche relative">
              <input type="radio" name="days" value={n} aria-label={plural(n, 'jour')} checked={days === n} onChange={() => onChange({ days: n })} className="peer sr-only" />
              <span
                className={`mx-auto flex size-11 items-center justify-center rounded-full font-display text-lg font-bold tabular-nums transition-colors peer-checked:bg-basilic peer-checked:text-white ${FOCUS_RING}`}
              >
                {n}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p aria-hidden="true" className="mt-5 mb-2 text-doux">
        À partir de quand ?
      </p>
      <Segmented label="À partir de quand ?" options={STARTS} value={startOn} onChange={(id) => onChange({ startOn: id })} />
      <fieldset className="mt-5">
        <legend className="mb-2 text-doux">Quels repas chaque jour ?</legend>
        <div className="flex flex-wrap gap-2">
          {SLOTS.map(({ id, name }) => (
            <Chip key={id} checked={slots.includes(id)} onChange={() => toggle(id)}>
              {name}
            </Chip>
          ))}
        </div>
      </fieldset>
    </>
  )
}

function CoachLine({ needs, slots, onOpen, onWholeDay }) {
  if (!needs) {
    return (
      <p className="mt-4 text-pretty">
        Donne ta taille, ton poids et ton objectif : le coach calcule ce qu'il te faut et règle chaque assiette au gramme.
      </p>
    )
  }
  const { covered } = menuTarget(needs, slots)
  return (
    <div className="mt-4">
      <p className="text-pretty">
        <strong className="font-semibold">
          {needs.protein} g de protéines et {formatInteger(needs.kcal)} kcal
        </strong>{' '}
        par jour.{' '}
        {covered <= 0.99 && `Les repas choisis en couvrent ${Math.round(covered * 100)}\u00a0%.`}
      </p>
      <div className="flex flex-wrap gap-x-5">
        <button type="button" onClick={onOpen} className="min-h-11 font-semibold text-basilic">
          Refaire mon bilan
        </button>
        {covered <= 0.99 && (
          <button type="button" onClick={onWholeDay} className="min-h-11 font-semibold text-basilic">
            Prévoir toute la journée
          </button>
        )}
      </div>
    </div>
  )
}

function Shortcut({ title, detail, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-17 w-full items-center gap-3 border-t-2 border-fond px-4 py-2.5 text-left first:border-0 active:bg-basilic/8">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-basilic">{title}</span>
        <span className="block text-sm text-doux">{detail}</span>
      </span>
      <ArrowRight size={20} strokeWidth={2.4} className="shrink-0 text-basilic" aria-hidden="true" />
    </button>
  )
}

/** Reprendre le menu en cours : le prochain repas s'il est aujourd'hui, ou le bilan quand la semaine est passée. */
function CurrentMenu({ plan, onResume, onEndWeek }) {
  if (isOver(plan)) return <Shortcut title="Finir ma semaine" detail="Dis ce qu'il te reste : le prochain menu coûtera moins cher" onClick={onEndWeek} />
  const meal = nextMeal(plan)
  const detail = meal ? `${slotOf(meal.slot).now} : ${lower(recipeOf(meal.recipeId).name)}` : `${describePlan(plan)}, ${storeName(plan.storeId)}`
  return <Shortcut title="Reprendre mon menu" detail={detail} onClick={onResume} />
}

/** Accueil : reprendre, cuisiner le frigo, ou composer un nouveau menu. */
export default function Home({
  prefs,
  setPrefs,
  plan,
  needs,
  extrasCents,
  pantry,
  composing,
  animated,
  onAnimated,
  deviceIsCalm,
  onBilan,
  onFridge,
  onBook,
  onEndWeek,
  onGenerate,
  onResume,
}) {
  const update = (changes) => setPrefs((current) => ({ ...current, ...changes }))
  const toggleIn = (key, id) =>
    setPrefs((current) => ({ ...current, [key]: current[key].includes(id) ? current[key].filter((x) => x !== id) : [...current[key], id] }))
  // Un seul réglage ouvert à la fois.
  const [openRow, setOpenRow] = useState(null)
  const row = (id) => ({ open: openRow === id, onToggle: () => setOpenRow(openRow === id ? null : id) })
  const [picking, setPicking] = useState(false)
  const [showcase] = useState(() => SHOWCASE[new Date().getDate() % SHOWCASE.length])

  const isCoach = prefs.mode === 'coach'
  // Le coach règle lui-même les protéines.
  const filters = isCoach ? prefs.filters.filter((f) => f !== 'proteine') : prefs.filters
  const { storeId, avoid, equipment, slots } = prefs
  const { favorites, banned } = useTaste()
  const pools = useMemo(() => {
    const kitchen = createKitchen({ storeId, avoid, equipment })
    const kinds = [...new Set(slots.map((id) => slotOf(id).kind))]
    return Object.fromEntries(kinds.map((kind) => [kind, kitchen.pool(kind, filters, banned).length]))
  }, [storeId, avoid, equipment, slots, filters.join(), banned])
  const recipeCount = Object.values(pools).reduce((sum, n) => sum + n, 0)
  const emptySlot = SLOTS.find((s) => slots.includes(s.id) && pools[s.kind] === 0)
  const mealCount = prefs.days * slots.length
  const tastes = [...FILTERS.filter((f) => filters.includes(f.id)).map((f) => f.name), ...(avoid.length > 0 ? [`${avoid.length} à éviter`] : [])]

  const submit = (event) => {
    event.preventDefault()
    if (isCoach && !needs) onBilan()
    else if (!emptySlot) onGenerate()
  }

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <header className="relative overflow-x-clip px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="absolute top-1 -right-24 w-64 animate-roule sm:right-0">
          <Plate recipeId={showcase} className="w-full" />
        </div>
        <p className="relative font-display font-bold text-basilic">PoutreCuisine</p>
        <h1 className="relative mt-14 max-w-[5.4em] font-display text-[2.7rem] leading-[0.98] font-extrabold tracking-tight">On mange quoi cette semaine&nbsp;?</h1>
      </header>

      <div className="flex-1 px-5 pt-9 pb-8">
        <div className="overflow-clip rounded-2xl bg-basilic-clair">
          {plan && <CurrentMenu plan={plan} onResume={onResume} onEndWeek={onEndWeek} />}
          <Shortcut
            title="Cuisiner avec ce que j'ai"
            detail={pantry.length > 0 ? `${plural(pantry.length, 'ingrédient')} chez toi` : 'Dis-moi ce que tu as dans le frigo et les placards'}
            onClick={onFridge}
          />
          <Shortcut title="Toutes les recettes" detail={`${recipes.length} plats${favorites.length > 0 ? `, dont ${plural(favorites.length, 'favori')}` : ' à parcourir'}`} onClick={onBook} />
        </div>

        <h2 className="mt-10 mb-4 font-display text-2xl font-extrabold">Nouveau menu</h2>
        <Segmented label="Façon de composer" options={MODES} value={prefs.mode} onChange={(mode) => update({ mode })} />
        {isCoach && <CoachLine needs={needs} slots={slots} onOpen={onBilan} onWholeDay={() => update({ slots: SLOTS.map((s) => s.id) })} />}

        <div className="mt-6">
          <BudgetField budget={prefs.budget} extrasCents={extrasCents} onChange={(budget) => update({ budget })} />
          <Row title="Repas" value={`${plural(prefs.days, 'jour')}${prefs.startOn === 'aujourdhui' ? '' : ` dès ${prefs.startOn}`}, ${listOf(SLOTS.filter((s) => slots.includes(s.id)).map((s) => lower(s.short)))}`} {...row('repas')}>
            <MealsField days={prefs.days} startOn={prefs.startOn} slots={slots} onChange={update} />
          </Row>
          <div className="flex min-h-15 items-center justify-between gap-3 border-t border-trait">
            <span className="font-medium">À table</span>
            <Stepper value={prefs.people} limits={PEOPLE} less="Une personne de moins" more="Une personne de plus" onChange={(people) => update({ people })}>
              {plural(prefs.people, 'personne')}
            </Stepper>
          </div>
          <Row title="Magasin" value={storeName(storeId)} {...row('magasin')}>
            <Segmented label="Magasin" options={STORES} value={storeId} onChange={(id) => update({ storeId: id })} />
          </Row>
          <Row title="Cuisson" value={equipment.length > 0 ? listOf(EQUIPMENT.filter((e) => equipment.includes(e.id)).map((e) => e.name)) : 'Rien'} {...row('cuire')}>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map(({ id, name }) => (
                <Chip key={id} checked={equipment.includes(id)} onChange={() => toggleIn('equipment', id)}>
                  {name}
                </Chip>
              ))}
            </div>
            {equipment.length === 0 && <p className="mt-3 text-doux">Sans rien pour cuire : salades, wraps, bols et tartines.</p>}
          </Row>
          <Row title="Mes goûts" value={tastes.length > 0 ? listOf(tastes) : 'Tout me va'} {...row('gouts')}>
            <div className="flex flex-wrap gap-2">
              {FILTERS.filter((f) => !isCoach || f.id !== 'proteine').map((filter) => (
                <Chip key={filter.id} checked={prefs.filters.includes(filter.id)} onChange={() => toggleIn('filters', filter.id)}>
                  {filter.name}
                </Chip>
              ))}
            </div>
            <h3 className="mt-5 mb-2 text-doux">Ce que je n'aime pas</h3>
            <div className="flex flex-wrap gap-2">
              {avoid.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-label={`Ne plus éviter : ${avoidName(id)}`}
                  onClick={() => toggleIn('avoid', id)}
                  className="touche flex min-h-11 items-center gap-1.5 rounded-full bg-alerte-clair pr-3 pl-4 font-medium text-alerte"
                >
                  {avoidName(id)}
                  <X size={17} strokeWidth={2.6} aria-hidden="true" />
                </button>
              ))}
              <button id="choisir-a-eviter" type="button" onClick={() => setPicking(true)} className="touche min-h-11 rounded-full px-2 font-semibold text-basilic">
                {avoid.length > 0 ? 'Ajouter un aliment' : 'Choisir des aliments à éviter'}
              </button>
            </div>
          </Row>
          <div className="border-y border-trait py-1.5">
            <Switch checked={animated} onChange={onAnimated}>
              <span>
                Animations
                {deviceIsCalm && <span className="block text-sm font-normal text-doux">Ton appareil demande de les limiter.</span>}
              </span>
            </Switch>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 bg-fond px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {emptySlot && (
          <p role="alert" className="animate-apparait pb-2 text-sm font-medium text-pretty text-alerte">
            Plus aucune recette pour le repas « {emptySlot.short} ». Retire un filtre ou un aliment à éviter, ajoute un appareil{banned.length > 0 && ', ou remets un plat écarté'}.
          </p>
        )}
        <button
          type="submit"
          aria-disabled={Boolean(emptySlot) || composing}
          className={`touche relative min-h-14 w-full overflow-hidden rounded-2xl text-lg font-semibold ${emptySlot ? 'bg-trait text-doux' : 'bg-basilic text-white'}`}
        >
          <span aria-live="polite">
            {composing ? 'Je compose ton menu' : isCoach && !needs ? 'Commencer par mon bilan' : mealCount === 1 ? 'Composer mon repas' : `Composer mes ${mealCount} repas`}
          </span>
          {composing && <span aria-hidden="true" className="absolute bottom-0 left-0 h-1.5 w-1/3 animate-attend rounded-full bg-etiquette" />}
        </button>
      </div>

      <IngredientPicker
        open={picking}
        onClose={() => setPicking(false)}
        openerId="choisir-a-eviter"
        title="Ce que je n'aime pas"
        intro="Ces aliments ne seront plus proposés. S'ils sont facultatifs dans une recette, ils en sont simplement retirés."
        placeholder="Champignons, oignon, feta…"
        chosen={avoid}
        onToggle={(id) => toggleIn('avoid', id)}
        barred
        families={FAMILIES}
        note="En cas d'allergie, vérifie toujours les étiquettes : un produit du commerce peut contenir autre chose."
        done={`Garder ${plural(recipeCount, 'recette')}`}
      />
    </form>
  )
}
