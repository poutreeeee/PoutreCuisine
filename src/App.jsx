import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import Bilan from './components/Bilan.jsx'
import Book from './components/Book.jsx'
import Fridge from './components/Fridge.jsx'
import Home from './components/Home.jsx'
import Results, { TABS } from './components/Results.jsx'
import TimerPill from './components/TimerPill.jsx'
import { usePersistentState } from './hooks/usePersistentState.js'
import { useReducedMotion } from './hooks/useReducedMotion.js'
import { useTaste } from './hooks/useTaste.jsx'
import { TimerProvider } from './hooks/useTimer.jsx'
import { useToday } from './hooks/useToday.js'
import { useView } from './hooks/useView.js'
import { createKitchen, estimatedPrice } from './utils/catalog.js'
import { compose, prepareCompose } from './utils/compose.js'
import { startDate, todayIndex } from './utils/dates.js'
import { plateFor, replaceMeals, swapMeals } from './utils/planner.js'
import {
  DEFAULT_NUTRITION,
  DEFAULT_PREFS,
  needsFrom,
  reviveChecked,
  reviveExtras,
  reviveNutrition,
  revivePantry,
  revivePlan,
  revivePrefs,
  revivePrices,
  reviveProfile,
  reviveRecipes,
} from './utils/saved.js'

export default function App() {
  // La semaine en cours, effacée par « Finir ma semaine ».
  const [plan, setPlan] = usePersistentState('plan', null, revivePlan)
  // { idArticle: nombre de paquets au moment où la case a été cochée }
  const [checked, setChecked] = usePersistentState('checked', {}, reviveChecked)
  // Articles hors repas : [{ id, name, aisle, cents }]
  const [extras, setExtras] = usePersistentState('extras', [], reviveExtras)

  // Les plats de la semaine d'avant, pour ne pas les resservir tout de suite.
  const [recent, setRecent] = usePersistentState('recent', [], reviveRecipes)
  const { favorites, banned } = useTaste()

  // Les réglages, conservés d'une semaine à l'autre.
  const [prefs, setPrefs] = usePersistentState('prefs', DEFAULT_PREFS, revivePrefs)
  const [pantry, setPantry] = usePersistentState('pantry', [], revivePantry)
  // { idMagasin: { idIngrédient: centimes } }
  const [customPrices, setCustomPrices] = usePersistentState('prices', {}, revivePrices)
  const [nutrition, setNutrition] = usePersistentState('nutrition', DEFAULT_NUTRITION, reviveNutrition)
  // Réponses au bilan du coach, ou null tant qu'il n'a pas été fait.
  const [profile, setProfile] = usePersistentState('profile', null, reviveProfile)

  const [tab, setTab] = usePersistentState('tab', 'meals', (id) => (TABS.some((t) => t.id === id) ? id : undefined))
  // Jour affiché dans le menu, compté depuis 0.
  const [day, setDay] = usePersistentState('day', 0, (v) => (Number.isInteger(v) && v >= 0 ? v : undefined))
  const [lastView, setLastView] = usePersistentState('view', 'home')
  const { view: asked, step, open, back, leaveBilan } = useView(lastView === 'plan' && plan !== null)
  const view = asked === 'plan' && !plan ? 'home' : asked
  const [composing, setComposing] = useState(false)
  // La fenêtre « Finir ma semaine ».
  const [ending, setEnding] = useState(false)
  const busy = useRef(false)

  // Animations : le réglage de l'appareil, sauf si on en a choisi un autre ici (true ou false).
  const [motionChoice, setMotionChoice] = usePersistentState('motion', null, (v) => (typeof v === 'boolean' ? v : undefined))
  const deviceIsCalm = useReducedMotion()
  const calm = motionChoice === null ? deviceIsCalm : !motionChoice
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-calme', calm)
  }, [calm])

  // En ouvrant l'app, et si la nuit passe entre-temps, le menu est à la page d'aujourd'hui.
  const today = useToday()
  useEffect(() => {
    const index = plan && todayIndex(plan, today)
    if (index !== null) setDay(index)
  }, [today])

  // Rouvrir l'app au magasin doit retomber directement sur la liste.
  useEffect(() => setLastView(view), [view, setLastView])
  // Partie avec son écran (retour du navigateur), la fenêtre ne revient pas avec lui.
  useEffect(() => {
    if (view !== 'plan') setEnding(false)
  }, [view])
  // Le calcul se prépare pendant qu'on règle son menu.
  useEffect(() => {
    if (view === 'home') prepareCompose()
  }, [view])

  // Nouvel écran : le clavier et les lecteurs d'écran repartent du haut. Le bilan s'en charge, question par question.
  const screenRef = useRef(null)
  const shownView = useRef(view)
  // Rien n'apparaît en fondu au lancement : l'app doit être là tout de suite.
  const firstView = useRef(view)
  if (view !== firstView.current) firstView.current = null
  useEffect(() => {
    if (shownView.current !== view && view !== 'bilan') screenRef.current.focus({ preventScroll: true })
    shownView.current = view
  }, [view])

  const needs = useMemo(() => needsFrom(nutrition, profile), [nutrition, profile])
  const extrasCents = extras.reduce((sum, e) => sum + (e.cents ?? 0), 0)
  // Un plan garde le magasin, les appareils et les goûts avec lesquels il a été composé. Un aliment écarté
  // depuis compte aussi : ce peut être une allergie.
  const { storeId, equipment } = view === 'plan' ? plan : prefs
  const planAvoid = view === 'plan' ? plan.avoid : null
  const avoid = useMemo(() => (planAvoid ? [...new Set([...planAvoid, ...prefs.avoid])] : prefs.avoid), [planAvoid, prefs.avoid])
  const kitchen = useMemo(
    () => createKitchen({ storeId, customPrices, pantry, avoid, equipment }),
    [storeId, customPrices, pantry, avoid, equipment],
  )

  /** Critères communs à la composition et au remplacement d'un repas. */
  const searchOptions = ({ budget, slots, filters, needs }) => ({
    // Les articles hors repas sont payés avec le même budget.
    budget: Math.round(budget * 100) - extrasCents,
    slots,
    // Le coach vise déjà les protéines qu'il faut.
    filters: needs ? filters.filter((f) => f !== 'proteine') : filters,
    banned,
    needs,
  })

  const handleGenerate = async () => {
    if (busy.current) return
    busy.current = true
    setComposing(true)
    const { startOn, ...settings } = prefs
    const request = { ...settings, start: startDate(startOn), needs: prefs.mode === 'coach' ? needs : null }
    let result
    try {
      result = await compose({
        ...searchOptions(request),
        days: request.days,
        people: request.people,
        favorites,
        recent: plan ? plan.meals.map((m) => m.recipeId) : recent,
        kitchen: { storeId, avoid, equipment, customPrices, pantry },
      })
    } finally {
      busy.current = false
      setComposing(false)
    }
    if (result.status === 'empty') return
    setPlan({ ...request, meals: result.meals, minCost: result.minCost ?? null, rejected: [] })
    // Les articles ajoutés à la main restent dans la liste, avec leur case.
    setChecked((current) => Object.fromEntries(Object.entries(current).filter(([id]) => extras.some((e) => e.id === id))))
    setTab('meals')
    setDay(0)
    open('plan')
  }

  /** Remplace des repas qui ont le même plat. Renvoie le résultat pour que l'écran puisse l'annoncer. */
  const handleReplace = (indexes) => {
    const result = replaceMeals({ ...searchOptions(plan), meals: plan.meals, rejected: plan.rejected, indexes, kitchen })
    if (result.meals === plan.meals) return result
    const replaced = plan.meals[indexes[0]].recipeId
    const rejected = [...plan.rejected.filter((id) => id !== replaced), replaced]
    setPlan({ ...plan, meals: result.meals, rejected })
    return result
  }

  // Le panier minimum calculé à la composition ne vaut plus rien si les prix, le stock ou les assiettes changent.
  const changePlan = (changes) => setPlan((current) => current && { ...current, ...changes, minCost: null })

  const handleMeal = (index, changes) => {
    const meals = plan.meals.map((meal, i) => (i === index ? { ...meal, ...changes } : meal))
    // Changer seulement de façon de cuisiner ne change rien aux courses.
    if (Object.keys(changes).join() === 'method') setPlan({ ...plan, meals })
    else changePlan({ meals })
  }

  /** Met un plat du frigo ou du livre à la place d'un repas. Une assiette que l'on n'a pas réglée prend la taille de ce repas. */
  const handlePlace = (index, { adjusted, ...meal }) => {
    const { day, slot } = plan.meals[index]
    const others = plan.meals.filter((_, i) => i !== index)
    const plate = adjusted ? {} : plateFor({ recipeId: meal.recipeId, day, slot, others, needs: plan.needs, slots: plan.slots, kitchen })
    handleMeal(index, { method: undefined, ...meal, ...plate })
    setDay(day)
  }

  /** Échange les plats de deux repas, puis montre le jour où le premier est parti. */
  const handleSwap = (from, to) => {
    const meals = swapMeals({ ...plan, from, to, kitchen })
    changePlan({ meals })
    setDay(meals[to].day)
    return meals
  }

  const toggleStock = (id) => {
    setPantry((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
    changePlan()
  }

  /** `cents` à null, ou égal à l'estimation : pas de prix corrigé pour cet ingrédient. */
  const handlePrice = (id, cents) => {
    const isEstimate = cents === null || cents === estimatedPrice(id, storeId)
    setCustomPrices((current) => {
      const { [id]: _, ...others } = current[storeId] ?? {}
      return { ...current, [storeId]: isEstimate ? others : { ...others, [id]: cents } }
    })
    changePlan()
  }

  /** Clôt la semaine : `kept`, parmi les restes proposés (`seen`), va dans le frigo. */
  const handleEnd = (kept, seen) => {
    setPantry((current) => [...current.filter((id) => !seen.includes(id)), ...kept])
    setRecent(plan.meals.map((m) => m.recipeId))
    setEnding(false)
    setPlan(null)
    setChecked({})
    setExtras([])
    back()
  }

  // Le frigo et le livre de recettes, ouverts depuis l'accueil.
  const shelf = {
    kitchen,
    needs: prefs.mode === 'coach' ? needs : null,
    slots: prefs.slots,
    people: prefs.people,
  }
  const page = (content) => (
    <div className="mx-auto max-w-xl px-5 pt-[max(0.25rem,env(safe-area-inset-top))] pb-24 lg:max-w-5xl">
      <button type="button" onClick={back} className="mb-3 -ml-2 flex min-h-12 items-center gap-1.5 rounded-lg px-2 font-semibold text-basilic">
        <ArrowLeft size={20} aria-hidden="true" />
        Accueil
      </button>
      {content}
    </div>
  )

  const handleBilan = (goals, answers) => {
    setNutrition((current) => ({ ...current, ...goals }))
    setProfile(answers)
    leaveBilan()
  }

  const screens = {
    plan: () => (
      <Results
        plan={plan}
        kitchen={kitchen}
        pantry={pantry}
        extras={extras}
        checked={checked}
        setChecked={setChecked}
        tab={tab}
        setTab={setTab}
        day={day}
        setDay={setDay}
        nutrition={nutrition}
        setNutrition={setNutrition}
        onMeal={handleMeal}
        onPlace={handlePlace}
        onReplace={handleReplace}
        onSwap={handleSwap}
        ending={ending}
        setEnding={setEnding}
        onEnd={handleEnd}
        onBack={back}
        onBudget={(budget) => {
          setPlan({ ...plan, budget })
          setPrefs((current) => ({ ...current, budget }))
        }}
        onPrice={handlePrice}
        onStock={toggleStock}
        onAddExtra={(extra) => setExtras((current) => [...current, { id: `article-${Date.now()}`, ...extra }])}
        onChangeExtra={(id, changes) =>
          setExtras((current) => current.map((e) => (e.id === id ? { ...e, ...changes } : e)))
        }
        onRemoveExtra={(id) => setExtras((current) => current.filter((e) => e.id !== id))}
      />
    ),
    frigo: () => page(<Fridge {...shelf} pantry={pantry} onStock={toggleStock} vegetarian={prefs.filters.includes('vegetarien')} />),
    recettes: () => page(<Book {...shelf} />),
    bilan: () => (
      <Bilan step={step} profile={profile} nutrition={nutrition} onStep={(n) => open('bilan', n)} onBack={back} onDone={handleBilan} />
    ),
    home: () => (
      <Home
        prefs={prefs}
        setPrefs={setPrefs}
        plan={plan}
        needs={needs}
        extrasCents={extrasCents}
        pantry={pantry}
        composing={composing}
        animated={!calm}
        onAnimated={setMotionChoice}
        deviceIsCalm={deviceIsCalm}
        onBilan={() => open('bilan', 0)}
        onFridge={() => open('frigo')}
        onBook={() => open('recettes')}
        onEndWeek={() => {
          setTab('meals')
          setEnding(true)
          open('plan')
        }}
        onGenerate={handleGenerate}
        onResume={() => open('plan')}
      />
    ),
  }

  return (
    <TimerProvider>
      <div key={view} ref={screenRef} tabIndex={-1} className={`outline-none ${firstView.current ? '' : 'animate-voile'}`}>
        {screens[view]()}
      </div>
      {/* Le plan pose le minuteur au-dessus de ses onglets ; ailleurs, le bas de l'écran est pris par les boutons. */}
      {view !== 'plan' && <TimerPill className="fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-20" />}
    </TimerProvider>
  )
}
