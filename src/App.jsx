import { useEffect, useMemo } from 'react'
import HomeForm from './components/HomeForm.jsx'
import Results from './components/Results.jsx'
import { usePersistentState } from './hooks/usePersistentState.js'
import { useView } from './hooks/useView.js'
import { createMarket, estimatedPrice, generatePlan, replaceMeal } from './utils/planner.js'
import {
  DEFAULT_NUTRITION,
  reviveChecked,
  reviveExtras,
  reviveNutrition,
  revivePantry,
  revivePlan,
  revivePrefs,
  revivePrices,
} from './utils/saved.js'

const DEFAULT_PREFS = { budget: 35, storeId: 'lidl', meals: 7, people: 1, filters: [] }

export default function App() {
  // La semaine en cours, effacée par « Réinitialiser la semaine ».
  const [plan, setPlan] = usePersistentState('plan', null, revivePlan)
  // { idArticle: nombre de paquets au moment où la case a été cochée }
  const [checked, setChecked] = usePersistentState('checked', {}, reviveChecked)
  // Articles hors repas : [{ id, name, aisle, cents }]
  const [extras, setExtras] = usePersistentState('extras', [], reviveExtras)

  // Les réglages, conservés d'une semaine à l'autre.
  const [prefs, setPrefs] = usePersistentState('prefs', DEFAULT_PREFS, revivePrefs)
  const [pantry, setPantry] = usePersistentState('pantry', [], revivePantry)
  // { idMagasin: { idIngrédient: centimes } }
  const [customPrices, setCustomPrices] = usePersistentState('prices', {}, revivePrices)
  const [nutrition, setNutrition] = usePersistentState('nutrition', DEFAULT_NUTRITION, reviveNutrition)

  const [tab, setTab] = usePersistentState('tab', 'meals', (t) => (t === 'meals' || t === 'list' ? t : undefined))
  const [lastView, setLastView] = usePersistentState('view', 'home')
  const { view, openPlan, goHome } = useView(lastView === 'plan' && plan !== null)

  // Rouvrir l'app au magasin doit retomber directement sur la liste.
  useEffect(() => setLastView(view), [view, setLastView])

  const extrasCents = extras.reduce((sum, e) => sum + (e.cents ?? 0), 0)
  const planStoreId = plan?.storeId ?? prefs.storeId
  const planMarket = useMemo(
    () => createMarket({ storeId: planStoreId, customPrices, pantry }),
    [planStoreId, customPrices, pantry],
  )

  /** Critères communs à la génération et au remplacement d'une recette. */
  const searchOptions = ({ budget, filters }) => ({
    // Les articles hors repas sont payés avec le même budget.
    budget: budget - extrasCents / 100,
    filters,
    proteinFocus: filters.includes('proteine') || nutrition.goalProtein !== null,
    proteinTarget: (nutrition.goalProtein ?? 0) / nutrition.mealsPerDay,
  })

  const handleGenerate = (request) => {
    const { budget, storeId, people, filters } = request
    const { meals, minCost = null } = generatePlan({
      ...searchOptions(request),
      count: request.meals,
      people,
      market: createMarket({ storeId, customPrices, pantry }),
    })
    setPlan({ budget, storeId, people, filters, meals, minCost, rejected: [] })
    // Les articles ajoutés à la main restent dans la liste, avec leur case.
    setChecked((current) => Object.fromEntries(Object.entries(current).filter(([id]) => extras.some((e) => e.id === id))))
    setTab('meals')
    openPlan()
  }

  /** Renvoie le résultat de replaceMeal pour que l'écran puisse l'annoncer. */
  const handleReplace = (index) => {
    const result = replaceMeal({ ...searchOptions(plan), meals: plan.meals, rejected: plan.rejected, index, market: planMarket })
    if (result.meals === plan.meals) return result
    const replaced = plan.meals[index].recipeId
    const rejected = [...plan.rejected.filter((id) => id !== replaced), replaced]
    setPlan({ ...plan, meals: result.meals, rejected })
    return result
  }

  // Le panier minimum calculé à la génération ne vaut plus rien si les prix, le stock ou les portions changent.
  const changePlan = (changes) => setPlan((current) => current && { ...current, ...changes, minCost: null })

  const handlePortions = (index, portions) =>
    changePlan({ meals: plan.meals.map((meal, i) => (i === index ? { ...meal, portions } : meal)) })

  const toggleStock = (id) => {
    setPantry((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
    changePlan()
  }

  /** `cents` à null, ou égal à l'estimation : pas de prix corrigé pour cet ingrédient. */
  const handlePrice = (id, cents) => {
    const isEstimate = cents === null || cents === estimatedPrice(id, planStoreId)
    setCustomPrices((current) => {
      const { [id]: _, ...others } = current[planStoreId] ?? {}
      return { ...current, [planStoreId]: isEstimate ? others : { ...others, [id]: cents } }
    })
    changePlan()
  }

  const handleReset = () => {
    setPlan(null)
    setChecked({})
    setExtras([])
    goHome()
  }

  if (view === 'plan' && plan) {
    return (
      <Results
        plan={plan}
        market={planMarket}
        extras={extras}
        checked={checked}
        setChecked={setChecked}
        tab={tab}
        setTab={setTab}
        nutrition={nutrition}
        setNutrition={setNutrition}
        onPortions={handlePortions}
        onReplace={handleReplace}
        onReset={handleReset}
        onBack={goHome}
        onPrice={handlePrice}
        onStock={toggleStock}
        onAddExtra={(extra) => setExtras((current) => [...current, { id: `article-${Date.now()}`, ...extra }])}
        onChangeExtra={(id, changes) =>
          setExtras((current) => current.map((e) => (e.id === id ? { ...e, ...changes } : e)))
        }
        onRemoveExtra={(id) => setExtras((current) => current.filter((e) => e.id !== id))}
      />
    )
  }
  return (
    <HomeForm
      prefs={prefs}
      setPrefs={setPrefs}
      plan={plan}
      extrasCents={extrasCents}
      pantry={pantry}
      onStock={toggleStock}
      nutrition={nutrition}
      setNutrition={setNutrition}
      onGenerate={handleGenerate}
      onResume={openPlan}
    />
  )
}
