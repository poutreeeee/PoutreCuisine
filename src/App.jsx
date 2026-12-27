import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import Bilan from './components/Bilan.jsx'
import Composing from './components/Composing.jsx'
import Home from './components/Home.jsx'
import Results from './components/Results.jsx'
import { usePersistentState } from './hooks/usePersistentState.js'
import { useView } from './hooks/useView.js'
import { createKitchen, estimatedPrice } from './utils/catalog.js'
import { composeMenu, replaceMeal } from './utils/planner.js'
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
} from './utils/saved.js'

/** Le calcul prend moins d'une seconde : on laisse le temps de voir le menu se composer. */
const SHOW_MS = 1700

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
  // Réponses au bilan du coach, ou null tant qu'il n'a pas été fait.
  const [profile, setProfile] = usePersistentState('profile', null, reviveProfile)

  const [tab, setTab] = usePersistentState('tab', 'meals', (t) => (t === 'meals' || t === 'list' ? t : undefined))
  // Jour affiché dans le menu, compté depuis 0.
  const [day, setDay] = usePersistentState('day', 0, (v) => (Number.isInteger(v) && v >= 0 ? v : undefined))
  const [lastView, setLastView] = usePersistentState('view', 'home')
  const { view: asked, step, open, back, leaveBilan } = useView(lastView === 'plan' && plan !== null)
  const view = asked === 'plan' && !plan ? 'home' : asked
  const [composing, setComposing] = useState(false)
  const busy = useRef(false)

  // Animations : le réglage de l'appareil, sauf si on en a choisi un autre ici (true ou false).
  const [motionChoice, setMotionChoice] = usePersistentState('motion', null, (v) => (typeof v === 'boolean' ? v : undefined))
  const deviceIsCalm = useReducedMotion()
  const calm = motionChoice === null ? Boolean(deviceIsCalm) : !motionChoice
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-calme', calm)
  }, [calm])

  // Rouvrir l'app au magasin doit retomber directement sur la liste.
  useEffect(() => setLastView(view), [view, setLastView])

  // Nouvel écran : le clavier et les lecteurs d'écran repartent du haut. Le bilan s'en charge, question par question.
  const screenRef = useRef(null)
  const shownView = useRef(view)
  useEffect(() => {
    if (shownView.current !== view && view !== 'bilan') screenRef.current.focus({ preventScroll: true })
    shownView.current = view
  }, [view])

  const needs = useMemo(() => needsFrom(nutrition, profile), [nutrition, profile])
  const extrasCents = extras.reduce((sum, e) => sum + (e.cents ?? 0), 0)
  // Un plan garde les goûts et les appareils avec lesquels il a été composé.
  const planStoreId = plan?.storeId ?? prefs.storeId
  const planAvoid = plan?.avoid
  const planEquipment = plan?.equipment
  const planKitchen = useMemo(
    () => createKitchen({ storeId: planStoreId, customPrices, pantry, avoid: planAvoid, equipment: planEquipment }),
    [planStoreId, customPrices, pantry, planAvoid, planEquipment],
  )

  /** Critères communs à la composition et au remplacement d'un repas. */
  const searchOptions = ({ budget, slots, filters, needs }) => ({
    // Les articles hors repas sont payés avec le même budget.
    budget: Math.round(budget * 100) - extrasCents,
    slots,
    // Le coach vise déjà les protéines qu'il faut.
    filters: needs ? filters.filter((f) => f !== 'proteine') : filters,
    needs,
  })

  const handleGenerate = async () => {
    if (busy.current) return
    busy.current = true
    setComposing(!calm)
    const request = { ...prefs, needs: prefs.mode === 'coach' ? needs : null }
    // Laisse l'écran d'attente s'ouvrir avant le calcul, qui occupe le téléphone un instant.
    const [result] = await Promise.all([
      wait(calm ? 0 : 550).then(() =>
        composeMenu({
          ...searchOptions(request),
          days: request.days,
          people: request.people,
          kitchen: createKitchen({ ...request, customPrices, pantry }),
        }),
      ),
      wait(calm ? 0 : SHOW_MS),
    ])
    busy.current = false
    setComposing(false)
    if (result.status === 'empty') return
    setPlan({ ...request, meals: result.meals, minCost: result.minCost ?? null, rejected: [] })
    // Les articles ajoutés à la main restent dans la liste, avec leur case.
    setChecked((current) => Object.fromEntries(Object.entries(current).filter(([id]) => extras.some((e) => e.id === id))))
    setTab('meals')
    setDay(0)
    open('plan')
  }

  /** Renvoie le résultat de replaceMeal pour que l'écran puisse l'annoncer. */
  const handleReplace = (index) => {
    const result = replaceMeal({ ...searchOptions(plan), meals: plan.meals, rejected: plan.rejected, index, kitchen: planKitchen })
    if (result.meals === plan.meals) return result
    const replaced = plan.meals[index].recipeId
    const rejected = [...plan.rejected.filter((id) => id !== replaced), replaced]
    setPlan({ ...plan, meals: result.meals, rejected })
    return result
  }

  // Le panier minimum calculé à la composition ne vaut plus rien si les prix, le stock ou les portions changent.
  const changePlan = (changes) => setPlan((current) => current && { ...current, ...changes, minCost: null })

  const handleMeal = (index, changes) => {
    const meals = plan.meals.map((meal, i) => (i === index ? { ...meal, ...changes } : meal))
    // Changer de façon de cuisiner ne change rien aux courses.
    if ('method' in changes) setPlan({ ...plan, meals })
    else changePlan({ meals })
  }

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
    back()
  }

  const handleBilan = (goals, answers) => {
    setNutrition((current) => ({ ...current, ...goals }))
    setProfile(answers)
    leaveBilan()
  }

  const screens = {
    plan: () => (
      <Results
        plan={plan}
        kitchen={planKitchen}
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
        onReplace={handleReplace}
        onReset={handleReset}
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
        animated={!calm}
        onAnimated={setMotionChoice}
        deviceIsCalm={deviceIsCalm}
        onStock={toggleStock}
        onBilan={() => open('bilan', 0)}
        onGenerate={handleGenerate}
        onResume={() => open('plan')}
      />
    ),
  }

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'never'}>
      <motion.div key={view} ref={screenRef} tabIndex={-1} className="outline-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
        {screens[view]()}
      </motion.div>
      <AnimatePresence>{composing && <Composing mode={prefs.mode} />}</AnimatePresence>
    </MotionConfig>
  )
}
