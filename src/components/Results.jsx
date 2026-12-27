import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { storeName } from '../data/options.js'
import { usePersistentState } from '../hooks/usePersistentState.js'
import { plural } from '../utils/format.js'
import { recipeById, summarize } from '../utils/planner.js'
import RecipeCard from './RecipeCard.jsx'
import ShoppingList from './ShoppingList.jsx'
import Summary from './Summary.jsx'

const REFUSALS = {
  none: 'Aucune autre recette ne tient dans le budget. Augmente-le ou remplace un autre repas.',
  exhausted: 'Toutes les recettes de ces filtres sont déjà dans ton plan.',
}

export default function Results({ plan, checked, setChecked, onReplace, onBack }) {
  const [tab, setTab] = usePersistentState('tab', 'meals', (t) => t === 'meals' || t === 'list')
  const summary = useMemo(() => summarize(plan.recipeIds, plan.storeId, plan.people), [plan])
  const meals = plan.recipeIds.length

  // Dernier remplacement demandé : { index, text, refused }
  const [notice, setNotice] = useState(null)
  const replace = (index) => {
    const { status, recipeIds } = onReplace(index)
    const refused = status in REFUSALS
    setNotice({ index, refused, text: refused ? REFUSALS[status] : `Remplacé par ${recipeById.get(recipeIds[index]).name}` })
  }

  // Une case cochée pour 1 paquet se décoche si un nouveau repas en demande 2.
  const isChecked = ({ ingredient, packs }) => checked[ingredient.id] >= packs
  const doneCount = summary.items.filter(isChecked).length

  const tabs = [
    { id: 'meals', label: 'Mes repas', count: meals },
    { id: 'list', label: 'Liste de courses', count: `${doneCount}/${summary.items.length}` },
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
          {meals} repas pour {plural(plan.people, 'personne')} chez {storeName(plan.storeId)}
        </h1>
      </header>

      <Summary summary={summary} plan={plan} />

      <div role="tablist" aria-label="Résultat" onKeyDown={onTabKey} className="sticky top-0 z-10 mt-6 flex border-b border-trait bg-fond px-5 pt-[env(safe-area-inset-top)]">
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

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="px-5 pt-5">
        {tab === 'meals' ? (
          <ul className="grid items-start gap-3 sm:grid-cols-2">
            {plan.recipeIds.map((id, index) => (
              <RecipeCard
                key={index}
                recipe={recipeById.get(id)}
                storeId={plan.storeId}
                people={plan.people}
                notice={notice?.index === index ? notice : null}
                onReplace={() => replace(index)}
              />
            ))}
          </ul>
        ) : (
          <ShoppingList
            summary={summary}
            storeId={plan.storeId}
            meals={meals}
            people={plan.people}
            isChecked={isChecked}
            onToggle={(item) =>
              setChecked(({ [item.ingredient.id]: _, ...rest }) =>
                isChecked(item) ? rest : { ...rest, [item.ingredient.id]: item.packs },
              )
            }
          />
        )}
      </div>
    </div>
  )
}
