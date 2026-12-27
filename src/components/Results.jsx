import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ShoppingBasket, Utensils } from 'lucide-react'
import { usePersistentState } from '../hooks/usePersistentState.js'
import { recipeById } from '../utils/catalog.js'
import { formatEuros } from '../utils/format.js'
import { summarize } from '../utils/planner.js'
import { toLines, totalCost } from '../utils/shopping.js'
import { glide, Sheet } from './Controls.jsx'
import Menu from './Menu.jsx'
import RecipeSheet from './RecipeSheet.jsx'
import ResetWeek from './ResetWeek.jsx'
import ShoppingList from './ShoppingList.jsx'
import Summary from './Summary.jsx'

const REFUSALS = {
  none: 'Aucune autre recette ne tient dans le budget. Augmente-le ou remplace un autre repas.',
  exhausted: 'Aucune autre recette possible avec tes choix.',
}

const TABS = [
  { id: 'meals', label: 'Menu', icon: Utensils },
  { id: 'list', label: 'Courses', icon: ShoppingBasket },
]

/** Barre du bas : les deux onglets et le total, toujours sous le pouce. */
function Dock({ tab, setTab, done, count, total, over }) {
  const onKey = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const other = tab === 'meals' ? 'list' : 'meals'
    setTab(other)
    document.getElementById(`tab-${other}`).focus()
  }
  return (
    <motion.div
      initial={{ y: 110 }}
      animate={{ y: 0 }}
      transition={{ ...glide, delay: 0.25 }}
      className="sur-foret fixed inset-x-0 bottom-0 z-20 mx-auto w-[min(26rem,calc(100%-1.5rem))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center gap-1 rounded-[1.4rem] bg-foret p-1.5 text-white shadow-[0_10px_30px_rgb(14_59_38_/_0.35)]">
        <div role="tablist" aria-label="Résultat" onKeyDown={onKey} className="grid flex-1 grid-cols-[2fr_3fr] gap-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const on = tab === id
            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="tab-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => setTab(id)}
                className={`relative flex min-h-13 items-center justify-center gap-2 rounded-2xl px-2 font-semibold transition-colors ${on ? 'text-encre' : 'text-white'}`}
              >
                {on && <motion.span layoutId="onglet" transition={glide} className="absolute inset-0 bg-etiquette" style={{ borderRadius: 16 }} />}
                <Icon size={20} strokeWidth={2.4} aria-hidden="true" className="relative shrink-0 max-[359px]:hidden" />
                <span className="relative">
                  {label}
                  {id === 'list' && (
                    <span className="ml-1.5 text-sm font-medium tabular-nums">
                      {done}/{count}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
        {/* Déjà annoncé plus haut aux lecteurs d'écran. */}
        <span aria-hidden="true" className={`px-2.5 font-display font-bold tabular-nums ${over ? 'text-[#ffb4a8]' : ''}`}>
          {formatEuros(total)}
        </span>
      </div>
    </motion.div>
  )
}

export default function Results({
  plan,
  kitchen,
  extras,
  checked,
  setChecked,
  tab,
  setTab,
  day,
  setDay,
  nutrition,
  setNutrition,
  onMeal,
  onReplace,
  onReset,
  onBack,
  onBudget,
  ...listActions
}) {
  const [hideChecked, setHideChecked] = usePersistentState('hideChecked', false, (v) => v === true)
  const summary = useMemo(() => summarize(plan.meals, kitchen), [plan.meals, kitchen])
  const lines = useMemo(() => toLines(summary.items, extras), [summary, extras])

  const budget = Math.round(plan.budget * 100)
  const total = totalCost(lines)

  // Repas ouvert en grand : son rang dans le plan.
  const [openIndex, setOpenIndex] = useState(null)
  // Dernier remplacement demandé : { index, text, warning, … }. Il ne vaut que tant que rien d'autre ne change.
  const [lastNotice, setNotice] = useState(null)
  const isCurrent = lastNotice?.meals === plan.meals && lastNotice.budget === plan.budget && lastNotice.kitchen === kitchen
  const notice = isCurrent ? lastNotice : null
  const replace = (index) => {
    const { status, meals } = onReplace(index)
    const done = `Remplacé par ${recipeById.get(meals[index].recipeId).name}`
    setNotice({
      index,
      meals,
      budget: plan.budget,
      kitchen,
      warning: status !== 'ok',
      text: REFUSALS[status] ?? (status === 'over' ? `${done}. C'est l'autre plat le moins cher, mais le total reste au-dessus du budget.` : done),
    })
  }

  // Une case cochée pour 1 paquet se décoche si un nouveau repas en demande 2.
  const isChecked = ({ id, packs }) => checked[id] >= packs
  const doneCount = lines.filter(isChecked).length
  const openMeal = plan.meals[openIndex]

  return (
    <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[5fr_7fr] lg:gap-8 lg:px-8">
      <div>
        <Summary
          summary={summary}
          plan={plan}
          budget={budget}
          total={total}
          extrasCents={total - summary.total}
          onBack={onBack}
          onBudget={onBudget}
        />
      </div>

      <div
        id="tab-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="min-w-0 px-5 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:px-0 lg:pt-6"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={glide}>
            {tab === 'meals' ? (
              <Menu
                plan={plan}
                kitchen={kitchen}
                day={Math.min(day, plan.days - 1)}
                setDay={setDay}
                showMacros={nutrition.show}
                onShowMacros={(show) => setNutrition((current) => ({ ...current, show }))}
                notice={notice}
                onOpen={setOpenIndex}
                onReplace={replace}
              />
            ) : (
              <ShoppingList
                plan={plan}
                kitchen={kitchen}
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
          </motion.div>
        </AnimatePresence>
      </div>

      <Dock tab={tab} setTab={setTab} done={doneCount} count={lines.length} total={total} over={total > budget} />

      <Sheet
        open={openMeal !== undefined}
        onClose={() => setOpenIndex(null)}
        openerId={`repas-${openIndex}`}
        label={openMeal ? recipeById.get(openMeal.recipeId).name : 'Recette'}
      >
        {openMeal && (
          <RecipeSheet
            key={openIndex}
            meal={openMeal}
            plan={plan}
            kitchen={kitchen}
            notice={notice?.index === openIndex ? notice : null}
            onChange={(changes) => onMeal(openIndex, changes)}
            onReplace={() => replace(openIndex)}
          />
        )}
      </Sheet>
    </div>
  )
}
