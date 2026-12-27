import { useEffect } from 'react'
import HomeForm from './components/HomeForm.jsx'
import Results from './components/Results.jsx'
import { BUDGET, FILTERS, MEALS, PEOPLE, STORES } from './data/options.js'
import { usePersistentState } from './hooks/usePersistentState.js'
import { useView } from './hooks/useView.js'
import { generatePlan, recipeById, replaceMeal } from './utils/planner.js'

const DEFAULT_PREFS = { budget: 35, storeId: 'lidl', meals: 7, people: 1, filters: [] }

const isBetween = (n, min, max) => Number.isFinite(n) && n >= min && n <= max
const isCount = (n, { min, max }) => Number.isInteger(n) && isBetween(n, min, max)
const isRequest = (r) =>
  isBetween(r.budget, BUDGET.min, BUDGET.max) &&
  STORES.some((s) => s.id === r.storeId) &&
  isCount(r.people, PEOPLE) &&
  Array.isArray(r.filters) &&
  r.filters.every((id) => FILTERS.some((f) => f.id === id))

const isPrefs = (p) => isRequest(p) && isCount(p.meals, MEALS)
const isPlan = (p) =>
  isRequest(p) &&
  Array.isArray(p.rejected) &&
  Array.isArray(p.recipeIds) &&
  p.recipeIds.length > 0 &&
  p.recipeIds.every((id) => recipeById.has(id))

export default function App() {
  const [prefs, setPrefs] = usePersistentState('prefs', DEFAULT_PREFS, isPrefs)
  const [plan, setPlan] = usePersistentState('plan', null, isPlan)
  // { idIngrédient: nombre de paquets au moment où la case a été cochée }
  const [checked, setChecked] = usePersistentState('checked', {}, (c) => typeof c === 'object')
  const [lastView, setLastView] = usePersistentState('view', 'home')
  const { view, openPlan, goHome } = useView(lastView === 'plan' && plan !== null)

  // Rouvrir l'app au magasin doit retomber directement sur la liste.
  useEffect(() => setLastView(view), [view, setLastView])

  const handleGenerate = (request) => {
    const { recipeIds, minCost = null } = generatePlan(request)
    const { budget, storeId, people, filters } = request
    setPlan({ budget, storeId, people, filters, recipeIds, minCost, rejected: [] })
    setChecked({})
    openPlan()
  }

  /** Renvoie le résultat de replaceMeal pour que l'écran puisse l'annoncer. */
  const handleReplace = (index) => {
    const result = replaceMeal({ ...plan, index })
    if (result.recipeIds === plan.recipeIds) return result
    const replaced = plan.recipeIds[index]
    const rejected = [...plan.rejected.filter((id) => id !== replaced), replaced]
    setPlan({ ...plan, recipeIds: result.recipeIds, rejected })
    return result
  }

  if (view === 'plan' && plan) {
    return <Results plan={plan} checked={checked} setChecked={setChecked} onReplace={handleReplace} onBack={goHome} />
  }
  return <HomeForm prefs={prefs} setPrefs={setPrefs} plan={plan} onGenerate={handleGenerate} onResume={openPlan} />
}
