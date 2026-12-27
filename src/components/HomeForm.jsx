import { useState } from 'react'
import { ArrowRight, ChefHat } from 'lucide-react'
import { BUDGET, FILTERS, MEALS, PEOPLE, STORES, storeName } from '../data/options.js'
import { formatEuros, formatInteger, plural } from '../utils/format.js'
import { filterRecipes } from '../utils/planner.js'
import { describePlan } from '../utils/shopping.js'
import { Chip, Fold, Stepper, Switch } from './Controls.jsx'
import NutritionSettings from './NutritionSettings.jsx'
import PantryPicker from './PantryPicker.jsx'

const clampBudget = (value) => Math.min(BUDGET.max, Math.max(BUDGET.min, value))
const mealNumbers = Array.from({ length: MEALS.max }, (_, i) => i + 1)

function Field({ title, aside, children }) {
  return (
    <fieldset className="min-w-0">
      <legend className="flex w-full items-baseline justify-between pb-2.5">
        <span className="font-display text-lg font-bold">{title}</span>
        {aside && <span className="text-sm text-doux">{aside}</span>}
      </legend>
      {children}
    </fieldset>
  )
}

function goalsText({ goalKcal, goalProtein }) {
  const goals = []
  if (goalKcal !== null) goals.push(`${formatInteger(goalKcal)} kcal`)
  if (goalProtein !== null) goals.push(`${goalProtein} g de protéines`)
  return goals.join(', ') || 'Facultatif'
}

export default function HomeForm({
  prefs,
  setPrefs,
  plan,
  extrasCents,
  pantry,
  onStock,
  nutrition,
  setNutrition,
  onGenerate,
  onResume,
}) {
  // Texte en cours de frappe : il peut être vide ou hors limites jusqu'à la validation.
  const [budgetText, setBudgetText] = useState(String(prefs.budget))
  const update = (changes) => setPrefs({ ...prefs, ...changes })

  const setBudget = (budget) => {
    setBudgetText(String(budget))
    update({ budget })
  }
  const typeBudget = (text) => {
    // Euros entiers : « 35,50 » compte pour 35, pas pour 3550.
    const digits = text.split(/[.,]/)[0].replace(/\D/g, '').slice(0, 3)
    setBudgetText(digits)
    const budget = Number(digits)
    if (budget === clampBudget(budget)) update({ budget })
  }
  const typedBudget = () => (budgetText === '' ? prefs.budget : clampBudget(Number(budgetText)))

  const toggleFilter = (id) =>
    update({ filters: prefs.filters.includes(id) ? prefs.filters.filter((f) => f !== id) : [...prefs.filters, id] })

  const submit = (event) => {
    event.preventDefault()
    const request = { ...prefs, budget: typedBudget() }
    setPrefs(request)
    onGenerate(request)
  }

  const available = filterRecipes(prefs.filters).length
  const sliderValue = Math.min(prefs.budget, BUDGET.sliderMax)
  const fill = ((sliderValue - BUDGET.min) / (BUDGET.sliderMax - BUDGET.min)) * 100

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header>
        <p className="flex items-center gap-2 font-display font-bold text-basilic">
          <ChefHat size={22} aria-hidden="true" />
          PoutreCuisine
        </p>
        <h1 className="mt-5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-tight text-balance">
          Des repas qui tiennent dans le budget
        </h1>
      </header>

      {plan && (
        <button
          type="button"
          onClick={onResume}
          className="mt-5 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-basilic-clair px-4 py-2.5 text-left font-medium text-basilic"
        >
          <span>
            Reprendre mon plan : {describePlan(plan)} chez {storeName(plan.storeId)}
          </span>
          <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
        </button>
      )}

      <div className="mt-7 flex flex-col gap-8 pb-8">
        <Field title="Budget total">
          <label className="flex items-center justify-center rounded-xl bg-etiquette px-4 py-3 font-display font-extrabold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-basilic">
            <span className="sr-only">Budget en euros</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              value={budgetText}
              onChange={(e) => typeBudget(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => setBudget(typedBudget())}
              style={{ width: `${Math.max(1, budgetText.length)}ch` }}
              className="box-content bg-transparent px-1 text-right text-7xl leading-none tabular-nums outline-none"
            />
            <span aria-hidden="true" className="self-start pt-1 text-4xl">
              €
            </span>
          </label>
          <input
            type="range"
            aria-label="Budget en euros, curseur"
            min={BUDGET.min}
            max={BUDGET.sliderMax}
            value={sliderValue}
            aria-valuetext={`${prefs.budget} €`}
            onChange={(e) => setBudget(Number(e.target.value))}
            style={{ '--fill': `${fill}%` }}
            className="slider mt-2 w-full rounded-lg"
          />
          <div aria-hidden="true" className="flex justify-between text-sm text-doux">
            <span>{BUDGET.min} €</span>
            <span>{BUDGET.sliderMax} €</span>
          </div>
          {extrasCents > 0 && (
            <p className="mt-2 text-sm text-doux">
              Ce budget paie aussi tes articles hors repas : {formatEuros(extrasCents)}.
            </p>
          )}
        </Field>

        <Field title="Magasin">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STORES.map((store) => (
              <label key={store.id} className="relative">
                <input
                  type="radio"
                  name="store"
                  value={store.id}
                  checked={prefs.storeId === store.id}
                  onChange={() => update({ storeId: store.id })}
                  className="peer sr-only"
                />
                <span className="flex min-h-13 items-center justify-center rounded-xl border-2 border-trait bg-white font-semibold peer-checked:border-basilic peer-checked:bg-basilic peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic">
                  {store.name}
                </span>
              </label>
            ))}
          </div>
        </Field>

        <Field title="Nombre de repas">
          <div className="grid grid-cols-7 gap-1.5">
            {mealNumbers.map((n) => (
              <label key={n} className="relative">
                <input
                  type="radio"
                  name="meals"
                  value={n}
                  checked={prefs.meals === n}
                  onChange={() => update({ meals: n })}
                  className="peer sr-only"
                />
                <span
                  className={`flex h-11 items-center justify-center rounded-lg font-semibold tabular-nums peer-checked:bg-basilic peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic ${
                    n < prefs.meals ? 'bg-basilic-clair text-basilic' : 'bg-white text-doux'
                  }`}
                >
                  {n}
                </span>
              </label>
            ))}
          </div>
        </Field>

        <Field title="Personnes par repas">
          <div className="flex items-center justify-between rounded-xl bg-white p-1.5">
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
        </Field>

        <Field title="Filtres" aside="Facultatif">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((filter) => (
              <Chip key={filter.id} checked={prefs.filters.includes(filter.id)} onChange={() => toggleFilter(filter.id)}>
                {filter.name}
              </Chip>
            ))}
          </div>
          {available < prefs.meals && (
            <p className="mt-3 text-sm text-doux">
              Seulement {plural(available, 'recette')} pour ces filtres : certaines reviendront plusieurs fois.
            </p>
          )}
        </Field>

        <div className="flex flex-col gap-3">
          <Fold title="Déjà chez moi" aside={pantry.length > 0 ? plural(pantry.length, 'ingrédient') : 'Facultatif'}>
            <PantryPicker pantry={pantry} onToggle={onStock} />
          </Fold>
          <Fold title="Nutrition" aside={goalsText(nutrition)}>
            <NutritionSettings nutrition={nutrition} setNutrition={setNutrition} />
            <div className="mt-3 border-t border-trait pt-1.5">
              <Switch checked={nutrition.show} onChange={(show) => setNutrition((current) => ({ ...current, show }))}>
                Afficher les macros des recettes
              </Switch>
            </div>
          </Fold>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-5 mt-auto border-t border-trait bg-fond px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button type="submit" className="min-h-14 w-full rounded-xl bg-basilic text-lg font-bold text-white active:bg-encre">
          Générer {prefs.meals} repas
        </button>
      </div>
    </form>
  )
}
