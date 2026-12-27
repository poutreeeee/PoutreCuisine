import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { storeName } from '../data/options.js'
import { usePersistentState } from '../hooks/usePersistentState.js'
import { formatEuros } from '../utils/format.js'
import { recipeById, summarize } from '../utils/planner.js'
import { describePlan, toLines, totalCost } from '../utils/shopping.js'
import NutritionPanel from './NutritionPanel.jsx'
import RecipeCard from './RecipeCard.jsx'
import ResetWeek from './ResetWeek.jsx'
import ShoppingList from './ShoppingList.jsx'
import Summary from './Summary.jsx'

const REFUSALS = {
  none: 'Aucune autre recette ne tient dans le budget. Augmente-le ou remplace un autre repas.',
  exhausted: 'Toutes les recettes de ces filtres sont déjà dans ton plan.',
}

/** Vrai quand l'élément est passé au-dessus de l'écran. */
function useScrolledPast(ref) {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return past
}

export default function Results({
  plan,
  market,
  extras,
  checked,
  setChecked,
  tab,
  setTab,
  nutrition,
  setNutrition,
  onPortions,
  onReplace,
  onReset,
  onBack,
  ...listActions
}) {
  const [hideChecked, setHideChecked] = usePersistentState('hideChecked', false, (v) => v === true)
  const summary = useMemo(() => summarize(plan.meals, market), [plan.meals, market])
  const lines = useMemo(() => toLines(summary.items, extras), [summary, extras])

  const budget = Math.round(plan.budget * 100)
  const total = totalCost(lines)
  const summaryRef = useRef(null)
  const summaryHidden = useScrolledPast(summaryRef)

  // Dernier remplacement demandé : { index, text, refused }
  const [notice, setNotice] = useState(null)
  const replace = (index) => {
    const { status, meals } = onReplace(index)
    const refused = status in REFUSALS
    setNotice({
      index,
      refused,
      text: refused ? REFUSALS[status] : `Remplacé par ${recipeById.get(meals[index].recipeId).name}`,
    })
  }

  // Une case cochée pour 1 paquet se décoche si un nouveau repas en demande 2.
  const isChecked = ({ id, packs }) => checked[id] >= packs
  const doneCount = lines.filter(isChecked).length

  const tabs = [
    { id: 'meals', label: 'Mes recettes', count: plan.meals.length },
    { id: 'list', label: 'Ma liste', count: `${doneCount}/${lines.length}` },
  ]
  const onTabKey = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const other = tab === 'meals' ? 'list' : 'meals'
    setTab(other)
    document.getElementById(`tab-${other}`).focus()
  }

  return (
    <div className="mx-auto max-w-3xl pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-3 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-basilic">
          <ArrowLeft size={20} aria-hidden="true" />
          Modifier
        </button>
        <h1 className="px-2 text-right font-display font-bold text-balance">
          {describePlan(plan)} chez {storeName(plan.storeId)}
        </h1>
      </header>

      <Summary
        ref={summaryRef}
        summary={summary}
        plan={plan}
        budget={budget}
        total={total}
        extrasCents={total - summary.total}
      />

      <div className="sticky top-0 z-10 mt-6 bg-fond px-5 pt-[env(safe-area-inset-top)]">
        <div role="tablist" aria-label="Résultat" onKeyDown={onTabKey} className="flex border-b border-trait">
          {tabs.map(({ id, label, count }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls="tab-panel"
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              className={`-mb-px flex min-h-13 flex-1 items-center justify-center gap-2 border-b-3 font-semibold ${
                tab === id ? 'border-basilic text-encre' : 'border-transparent text-doux'
              }`}
            >
              {label}
              <span className="text-sm font-medium tabular-nums text-doux">{count}</span>
            </button>
          ))}
        </div>
        {/* Rappel du budget quand le résumé n'est plus à l'écran. Déjà annoncé plus haut aux lecteurs d'écran. */}
        {summaryHidden && (
          <p
            aria-hidden="true"
            className="absolute inset-x-0 top-full flex justify-between border-b border-trait bg-fond px-5 py-1.5 text-sm tabular-nums"
          >
            <span>
              <strong>{formatEuros(total)}</strong> sur {formatEuros(budget)}
            </span>
            <strong className={total > budget ? 'text-alerte' : 'text-basilic'}>
              {total > budget ? `${formatEuros(total - budget)} de trop` : `reste ${formatEuros(budget - total)}`}
            </strong>
          </p>
        )}
      </div>

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="px-5 pt-5">
        {tab === 'meals' ? (
          <>
            <NutritionPanel meals={plan.meals} nutrition={nutrition} setNutrition={setNutrition} />
            <ul className="grid items-start gap-3 sm:grid-cols-2">
              {plan.meals.map(({ recipeId, portions }, index) => (
                <RecipeCard
                  key={index}
                  recipe={recipeById.get(recipeId)}
                  portions={portions}
                  people={plan.people}
                  market={market}
                  showMacros={nutrition.show}
                  notice={notice?.index === index ? notice : null}
                  onPortions={(value) => onPortions(index, value)}
                  onReplace={() => replace(index)}
                />
              ))}
            </ul>
          </>
        ) : (
          <ShoppingList
            plan={plan}
            market={market}
            lines={lines}
            stock={summary.stock}
            isChecked={isChecked}
            hideChecked={hideChecked}
            setHideChecked={setHideChecked}
            onToggle={(line) =>
              setChecked(({ [line.id]: _, ...rest }) => (isChecked(line) ? rest : { ...rest, [line.id]: line.packs }))
            }
            {...listActions}
          />
        )}
        <ResetWeek onReset={onReset} />
      </div>
    </div>
  )
}
