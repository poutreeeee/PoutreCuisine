import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { ACTIVITIES, AGE, GOALS, GOAL_KCAL, GOAL_PROTEIN, HEIGHT, SEXES, WEIGHT, goalOf } from '../data/options.js'
import { withMacros } from '../utils/coach.js'
import { formatInteger } from '../utils/format.js'
import { DEFAULT_PROFILE, needsFrom } from '../utils/saved.js'
import { ProgressBar, Ring, Rolling, Segmented, useDelayed } from './Controls.jsx'
import Ruler from './Ruler.jsx'

const STEPS = ['objectif', 'toi', 'mesures', 'activite', 'resultat']

/** Trois silhouettes de courbe : la balance descend, reste, ou monte. */
const GOAL_LINES = { perdre: 'M4 10C16 10 22 34 44 36', stable: 'M4 23C14 16 20 30 30 23S40 20 44 23', muscle: 'M4 36C18 35 24 12 44 9' }

function GoalLine({ id }) {
  return (
    <svg viewBox="0 0 48 46" width={48} height={46} aria-hidden="true" className="shrink-0">
      <path d={GOAL_LINES[id]} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" />
    </svg>
  )
}

/** Plus on bouge, plus il y a de barres. */
function Level({ level }) {
  return (
    <span aria-hidden="true" className="flex h-9 w-12 shrink-0 items-end justify-center gap-1">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`w-1.5 rounded-full bg-current ${i <= level ? '' : 'opacity-25'}`} style={{ height: `${35 + i * 20}%` }} />
      ))}
    </span>
  )
}

/** Grande option à choisir ; `onPick` passe à la suite. */
function BigChoice({ checked, onPick, visual, name, detail }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onPick}
      className={`touche flex min-h-18 w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors ${checked ? 'bg-etiquette text-encre' : 'bg-white/12 text-white'}`}
    >
      {visual}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl leading-tight font-bold">{name}</span>
        {detail && <span className={`block text-sm ${checked ? '' : 'text-white/80'}`}>{detail}</span>}
      </span>
      {checked && <Check size={24} strokeWidth={3} className="shrink-0" aria-hidden="true" />}
    </button>
  )
}

const MACRO_LOOK = [
  { key: 'protein', name: 'Protéines', color: 'bg-tomate', kcal: 4 },
  { key: 'carbs', name: 'Glucides', color: 'bg-mais', kcal: 4 },
  { key: 'fat', name: 'Lipides', color: 'bg-prune', kcal: 9 },
]

/** Titre d'une question. Il prend le focus : les lecteurs d'écran repartent de là. */
function Title({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.focus({ preventScroll: true })
  }, [])
  return (
    <h1 ref={ref} tabIndex={-1} className="mb-6 font-display text-3xl leading-tight font-extrabold text-balance outline-none">
      {children}
    </h1>
  )
}

function Result({ needs, profile }) {
  const isManual = needs.goal === undefined
  // Les chiffres partent de zéro et roulent jusqu'au résultat.
  const shown = useDelayed(true)
  const kcal = formatInteger(needs.kcal)
  return (
    <div className="text-center">
      <Title>Voilà ce qu'il te faut chaque jour</Title>
      <div className="flex justify-center">
        <Ring percent={shown ? 100 : 0} size={216} width={20} color="var(--color-etiquette)" track="rgb(255 255 255 / 0.14)">
          <span className="block font-display text-6xl leading-none font-extrabold tabular-nums">
            <span className="sr-only">{kcal}</span>
            <Rolling text={shown ? kcal : kcal.replace(/\d/g, '0')} />
          </span>
          <span className="mt-1 block text-lg text-white/85">kcal</span>
        </Ring>
      </div>
      <dl className="mt-7 grid grid-cols-3 gap-3">
        {MACRO_LOOK.map(({ key, name, color, kcal }) => (
          <div key={key} className="rounded-2xl bg-white/12 px-2 py-3">
            <dt className="text-sm text-white/85">{name}</dt>
            <dd className="font-display text-2xl font-bold tabular-nums">{needs[key]} g</dd>
            <dd aria-hidden="true" className="mt-2 px-1">
              <ProgressBar label={name} percent={((needs[key] * kcal) / needs.kcal) * 100} color={color} track="bg-white/20" className="h-1.5" />
            </dd>
          </div>
        ))}
      </dl>
      {!isManual && (
        <p className="mx-auto mt-5 max-w-prose text-pretty text-white/90">
          {profile.goal === 'perdre' && needs.goal === 'stable'
            ? `Pour ta taille, ton poids est déjà bas : le menu vise à le garder, pas à en perdre.`
            : needs.kcal === GOAL_KCAL.max
              ? `Tu dépenses environ ${formatInteger(needs.spent)} kcal par jour. L'app ne compose pas de menu au-delà de ${formatInteger(GOAL_KCAL.max)} kcal.`
              : {
                  perdre: `Tu dépenses environ ${formatInteger(needs.spent)} kcal par jour. Le menu en apporte un peu moins, pour un rythme que tu peux tenir.`,
                  stable: `C'est à peu près ce que tu dépenses par jour, pour ${goalOf('stable').verb}.`,
                  muscle: `Tu dépenses environ ${formatInteger(needs.spent)} kcal par jour. Le menu en apporte un peu plus, avec assez de protéines.`,
                }[needs.goal]}
        </p>
      )}
      <p className="mx-auto mt-4 max-w-prose text-sm text-pretty text-white/75">
        Estimation pour un adulte en bonne santé. Enceinte, malade, ou si manger est difficile pour toi, vois d'abord un médecin
        ou un diététicien. Ces informations restent sur ton téléphone.
      </p>
    </div>
  )
}

/**
 * Le bilan du coach, une question à la fois. `step` vient de l'historique :
 * le bouton retour du téléphone revient à la question précédente.
 */
export default function Bilan({ step, profile: saved, nutrition, onStep, onBack, onDone }) {
  const [profile, setProfile] = useState(saved ?? DEFAULT_PROFILE)
  const [touched, setTouched] = useState(saved !== null)
  const [manual, setManual] = useState(nutrition.source === 'chiffres')
  const [goals, setGoals] = useState({ kcal: nutrition.goalKcal ?? 2000, protein: nutrition.goalProtein ?? 100 })
  const lastStep = useRef(step)
  const way = step >= lastStep.current ? 1 : -1

  useEffect(() => {
    lastStep.current = step
    window.scrollTo(0, 0)
  }, [step])

  const update = (changes) => setProfile((current) => ({ ...current, ...changes }))
  const name = STEPS[step]
  const needs =
    manual && step === 1
      ? withMacros({ kcal: goals.kcal, protein: goals.protein })
      : needsFrom({ source: 'bilan', goalKcal: null, goalProtein: null }, profile)

  const screens = {
    objectif: () => (
      <>
        <Title>Quel est ton objectif ?</Title>
        <div className="flex flex-col gap-3">
          {GOALS.map(({ id, name }) => (
            <BigChoice
              key={id}
              checked={touched && !manual && profile.goal === id}
              name={name}
              visual={<GoalLine id={id} />}
              onPick={() => {
                setManual(false)
                setTouched(true)
                update({ goal: id })
                onStep(1)
              }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setManual(true)
            onStep(1)
          }}
          className="mx-auto mt-6 block min-h-12 rounded-lg px-3 font-semibold text-etiquette underline underline-offset-4"
        >
          J'ai déjà mes chiffres
        </button>
      </>
    ),
    chiffres: () => (
      <>
        <Title>Tes objectifs par jour</Title>
        <div className="flex flex-col gap-9">
          <Ruler label="Calories" unit="kcal" limits={GOAL_KCAL} step={50} major={10} value={goals.kcal} onChange={(kcal) => setGoals((g) => ({ ...g, kcal }))} />
          <Ruler label="Protéines" unit="g" limits={GOAL_PROTEIN} step={5} major={10} value={goals.protein} onChange={(protein) => setGoals((g) => ({ ...g, protein }))} />
        </div>
      </>
    ),
    toi: () => (
      <>
        <Title>Parle-moi de toi</Title>
        <Segmented dark label="Sexe, pour estimer ta dépense au repos" options={SEXES} value={profile.sex} onChange={(sex) => update({ sex })} className="mb-10" />
        <Ruler label="Âge" unit="ans" limits={AGE} value={profile.age} onChange={(age) => update({ age })} />
        <p className="mt-6 text-center text-sm text-pretty text-white/75">Le coach s'adresse aux adultes, à partir de 18 ans.</p>
      </>
    ),
    mesures: () => (
      <>
        <Title>Ta taille et ton poids</Title>
        <div className="flex flex-col gap-9">
          <Ruler label="Taille" unit="cm" limits={HEIGHT} value={profile.height} onChange={(height) => update({ height })} />
          <Ruler label="Poids" unit="kg" limits={WEIGHT} value={profile.weight} onChange={(weight) => update({ weight })} />
        </div>
      </>
    ),
    activite: () => (
      <>
        <Title>Tu bouges beaucoup ?</Title>
        <div className="flex flex-col gap-3">
          {ACTIVITIES.map(({ id, name, detail }, i) => (
            <BigChoice
              key={id}
              checked={saved !== null && profile.activity === id}
              name={name}
              detail={detail}
              visual={<Level level={i} />}
              onPick={() => {
                update({ activity: id })
                onStep(4)
              }}
            />
          ))}
        </div>
      </>
    ),
    resultat: () => <Result needs={needs} profile={profile} />,
  }
  const screen = manual && step === 1 ? 'chiffres' : name
  const isLast = screen === 'resultat' || screen === 'chiffres'
  // Un choix parmi de grandes cartes avance tout seul ; les réglages ont besoin d'un bouton.
  const hasButton = isLast || screen === 'toi' || screen === 'mesures'
  const total = manual ? 2 : STEPS.length

  const finish = () => {
    if (screen === 'chiffres') onDone({ source: 'chiffres', goalKcal: goals.kcal, goalProtein: goals.protein }, saved)
    else onDone({ source: 'bilan' }, profile)
  }

  return (
    <div className="sur-foret min-h-dvh overflow-x-clip bg-foret text-white">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Retour" onClick={onBack} className="-ml-2 flex size-12 items-center justify-center rounded-full">
            <ArrowLeft size={24} aria-hidden="true" />
          </button>
          <div className="flex-1 pr-10">
            <ProgressBar
              label="Avancement du bilan"
              percent={((step + 1) / total) * 100}
              valueText={`Étape ${step + 1} sur ${total}`}
              color="bg-etiquette"
              track="bg-white/18"
              className="h-1.5"
            />
          </div>
        </div>

        <div className="relative flex flex-1 flex-col justify-center py-7">
          <div key={screen} className="animate-glisse" style={{ '--sens': way }}>
            {screens[screen]()}
          </div>
        </div>

        {hasButton && (
          <button
            type="button"
            onClick={isLast ? finish : () => onStep(step + 1)}
            className="touche min-h-14 w-full rounded-2xl bg-etiquette text-lg font-bold text-encre"
          >
            {isLast ? 'Garder ces objectifs' : 'Continuer'}
          </button>
        )}
      </div>
    </div>
  )
}
