import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, BookOpen, RefreshCw, Refrigerator, ShoppingBasket, Utensils } from 'lucide-react'
import { slotOf } from '../data/options.js'
import { usePersistentState } from '../hooks/usePersistentState.js'
import { recipeOf } from '../utils/catalog.js'
import { dayOf, isPast } from '../utils/dates.js'
import { summarize } from '../utils/planner.js'
import { toLines, totalCost } from '../utils/shopping.js'
import Book from './Book.jsx'
import { Sheet } from './Controls.jsx'
import EndWeek from './EndWeek.jsx'
import Fridge from './Fridge.jsx'
import MealPicker from './MealPicker.jsx'
import Menu from './Menu.jsx'
import RecipeSheet from './RecipeSheet.jsx'
import ShoppingList from './ShoppingList.jsx'
import Summary from './Summary.jsx'
import TimerPill from './TimerPill.jsx'

const REFUSALS = {
  none: 'Aucune autre recette ne tient dans le budget. Augmente-le ou change un autre repas.',
  exhausted: 'Aucune autre recette possible avec tes choix.',
}

export const TABS = [
  { id: 'meals', label: 'Menu', icon: Utensils },
  { id: 'list', label: 'Courses', icon: ShoppingBasket },
  { id: 'fridge', label: 'Frigo', icon: Refrigerator },
  { id: 'book', label: 'Recettes', icon: BookOpen },
]

/** Barre du bas : les onglets, toujours sous le pouce. */
function Dock({ tab, setTab, left }) {
  const onKey = (event) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!way) return
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + way + TABS.length) % TABS.length].id
    setTab(next)
    document.getElementById(`tab-${next}`).focus()
  }
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-trait bg-fond pb-[env(safe-area-inset-bottom)]">
      <div role="tablist" aria-label="Résultat" onKeyDown={onKey} className="mx-auto grid max-w-xl grid-cols-4">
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
              className={`touche flex min-h-16 flex-col items-center justify-center gap-1 text-sm transition-colors focus-visible:-outline-offset-3 ${on ? 'font-semibold text-basilic' : 'text-doux'}`}
            >
              <Icon size={23} strokeWidth={on ? 2.5 : 2} aria-hidden="true" />
              <span>
                {label}
                {id === 'list' && left > 0 && <span className="tabular-nums"> ({left})</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function Results({
  plan,
  kitchen,
  pantry,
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
  onPlace,
  onReplace,
  onSwap,
  ending,
  setEnding,
  onEnd,
  onBack,
  onBudget,
  ...listActions
}) {
  const [hideChecked, setHideChecked] = usePersistentState('hideChecked', false, (v) => v === true)
  const summary = useMemo(() => summarize(plan.meals, kitchen), [plan.meals, kitchen])
  const lines = useMemo(() => toLines(summary.items, extras), [summary, extras])

  const budget = Math.round(plan.budget * 100)
  const total = totalCost(lines)

  // Le menu et ses courses ; les autres onglets servent aussi hors de la semaine.
  const isWeek = tab === 'meals' || tab === 'list'

  // Chaque onglet retrouve l'endroit où on l'avait laissé.
  const scrolls = useRef({})
  const shownTab = useRef(tab)
  const changeTab = (next) => {
    scrolls.current[tab] = window.scrollY
    setTab(next)
  }
  useLayoutEffect(() => {
    if (shownTab.current === tab) return
    shownTab.current = tab
    window.scrollTo(0, scrolls.current[tab] ?? 0)
  }, [tab])
  // Plat du frigo mis au menu : on retrouve sa ligne en arrivant sur l'onglet.
  const placed = useRef(null)
  useEffect(() => {
    if (placed.current !== null) document.getElementById(`repas-${placed.current}`)?.focus()
    placed.current = null
  }, [tab])

  // Repas ouvert en grand : son rang dans le plan.
  const [openIndex, setOpenIndex] = useState(null)
  // Dernier changement demandé : { index, text, warning, … }. Il ne vaut que tant que rien d'autre ne change.
  const [lastNotice, setNotice] = useState(null)
  const announce = (notice) => setNotice({ budget: plan.budget, kitchen, ...notice })
  const isCurrent = lastNotice?.meals === plan.meals && lastNotice.budget === plan.budget && lastNotice.kitchen === kitchen
  const notice = isCurrent ? lastNotice : null
  /** Remplace ces repas, qui ont le même plat. Le résultat s'affiche sur le premier. */
  const replace = (...indexes) => {
    const { status, meals } = onReplace(indexes)
    const [index] = indexes
    const changed = indexes.filter((i) => meals[i] !== plan.meals[i])
    const names = [...new Set(changed.map((i) => recipeOf(meals[i].recipeId).name))]
    const done = `Remplacé par ${names.join(' et ')}`
    const refusal = REFUSALS[status] && (changed.length > 0 ? `${done}, mais pas à chaque repas. ${REFUSALS[status]}` : REFUSALS[status])
    announce({
      index,
      meals,
      warning: status !== 'ok',
      text: refusal ?? (status === 'over' ? `${done}. C'est l'autre plat le moins cher, mais le total reste au-dessus du budget.` : done),
    })
  }

  /** Un plat écarté quitte tous les repas à venir. Ceux d'hier ont été mangés, et leurs courses faites. */
  const ban = () => {
    const places = plan.meals.flatMap(({ recipeId, day }, i) => (recipeId === openMeal.recipeId && !isPast(plan.start, day) ? [i] : []))
    if (places.length > 0) replace(...places.toSorted((a, b) => (b === openIndex) - (a === openIndex)))
  }

  /** La fiche reste ouverte sur le même plat, à sa nouvelle place. */
  const swap = (to) => {
    const meals = onSwap(openIndex, to)
    const { day, slot } = meals[to]
    announce({ index: to, meals, isShown: true, text: `Échangé. Ce plat est prévu ${dayOf(plan.start, day).inline}, ${slotOf(slot).name.toLowerCase()}.` })
    setOpenIndex(to)
  }

  // Une case cochée pour 1 paquet se décoche si un nouveau repas en demande 2.
  const isChecked = ({ id, packs }) => checked[id] >= packs
  const openMeal = plan.meals[openIndex]
  const openNotice = notice?.index === openIndex ? notice : null
  const momentOf = ({ day, slot }) => `${dayOf(plan.start, day).title}, ${slotOf(slot).name.toLowerCase()}`
  const again = openMeal ? [...new Set(plan.meals.filter((m) => m.recipeId === openMeal.recipeId && m.day !== openMeal.day).map((m) => dayOf(plan.start, m.day).inline))] : []

  const shelf = {
    kitchen,
    needs: plan.needs,
    slots: plan.slots,
    people: plan.people,
    plan,
    onPlace: (index, meal) => {
      onPlace(index, meal)
      placed.current = index
      changeTab('meals')
    },
  }
  const panels = {
    meals: () => (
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
    ),
    list: () => (
      <ShoppingList
        plan={plan}
        kitchen={kitchen}
        lines={lines}
        stock={summary.stock}
        isChecked={isChecked}
        hideChecked={hideChecked}
        setHideChecked={setHideChecked}
        onToggle={(line) => setChecked(({ [line.id]: _, ...rest }) => (isChecked(line) ? rest : { ...rest, [line.id]: line.packs }))}
        {...listActions}
      />
    ),
    fridge: () => (
      <div className="pt-[max(1.5rem,env(safe-area-inset-top))]">
        <Fridge {...shelf} pantry={pantry} onStock={listActions.onStock} vegetarian={plan.filters.includes('vegetarien')} />
      </div>
    ),
    book: () => (
      <div className="pt-[max(1.5rem,env(safe-area-inset-top))]">
        <Book {...shelf} />
      </div>
    ),
  }

  return (
    <div className="mx-auto max-w-xl px-5 pb-[calc(9rem+env(safe-area-inset-bottom))] lg:max-w-5xl">
      {isWeek && (
        <Summary summary={summary} plan={plan} budget={budget} total={total} extrasCents={total - summary.total} onBack={onBack} onBudget={onBudget} />
      )}
      <div key={tab} id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="animate-apparait">
        {panels[tab]()}
      </div>
      {isWeek && (
        <EndWeek open={ending} setOpen={setEnding} items={summary.items} stock={summary.stock} isBought={({ ingredient, packs }) => isChecked({ id: ingredient.id, packs })} onEnd={onEnd} />
      )}

      <TimerPill className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20" />
      <Dock tab={tab} setTab={changeTab} left={lines.filter((line) => !isChecked(line)).length} />

      <Sheet open={openMeal !== undefined} onClose={() => setOpenIndex(null)} openerId={`repas-${openIndex}`} label={openMeal ? recipeOf(openMeal.recipeId).name : 'Recette'}>
        {openMeal && (
          <RecipeSheet
            meal={openMeal}
            context={momentOf(openMeal)}
            note={again.length > 0 ? `Aussi prévu ${again.join(', ')} : cuisine tout en une fois si ça t'arrange.` : null}
            kitchen={kitchen}
            onChange={(changes) => onMeal(openIndex, changes)}
            onBan={ban}
          >
            <button
              type="button"
              onClick={() => replace(openIndex)}
              className="touche flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-basilic-clair text-lg font-semibold text-basilic"
            >
              <RefreshCw size={19} strokeWidth={2.4} aria-hidden="true" />
              Changer de plat
            </button>
            <MealPicker
              plan={plan}
              accepts={(meal, index) => index !== openIndex && meal.recipeId !== openMeal.recipeId && slotOf(meal.slot).kind === slotOf(openMeal.slot).kind}
              action="Échanger avec un autre repas"
              title="Échanger avec quel repas ?"
              icon={ArrowLeftRight}
              onPick={swap}
            />
            <p role="status" className={openNotice?.warning ? 'text-sm text-alerte' : openNotice?.isShown ? 'text-center font-medium text-basilic' : 'sr-only'}>
              {openNotice?.text}
            </p>
          </RecipeSheet>
        )}
      </Sheet>
    </div>
  )
}
