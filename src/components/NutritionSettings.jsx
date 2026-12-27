import { useState } from 'react'
import { GOAL_KCAL, GOAL_PROTEIN, MEALS_PER_DAY } from '../data/options.js'
import { Stepper } from './Controls.jsx'

function GoalInput({ label, unit, limits, value, example, onChange }) {
  // Texte en cours de frappe : il peut être hors limites jusqu'à la validation.
  const [text, setText] = useState(value === null ? '' : String(value))

  const type = (raw) => {
    const digits = raw.split(/[.,]/)[0].replace(/\D/g, '').slice(0, 4)
    setText(digits)
    const goal = Number(digits)
    if (digits === '') onChange(null)
    else if (goal >= limits.min && goal <= limits.max) onChange(goal)
  }
  const settle = () => {
    if (text === '') return
    const goal = Math.min(limits.max, Math.max(limits.min, Number(text)))
    setText(String(goal))
    onChange(goal)
  }

  return (
    <label className="block min-w-0">
      <span className="text-sm font-medium">{label}</span>
      <span className="mt-1 flex items-center gap-2 rounded-lg border-2 border-trait bg-white px-3 focus-within:border-basilic">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={example}
          value={text}
          onChange={(e) => type(e.target.value)}
          onBlur={settle}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            // Sur l'accueil, Entrée enverrait le formulaire et remplacerait le plan en cours.
            e.preventDefault()
            e.currentTarget.blur()
          }}
          enterKeyHint="done"
          className="min-h-11 w-full min-w-0 bg-transparent text-base tabular-nums outline-none placeholder:text-doux"
        />
        <span className="text-doux">{unit}</span>
      </span>
    </label>
  )
}

/** Objectifs par jour (facultatifs) et nombre de repas pris dans le plan chaque jour. */
export default function NutritionSettings({ nutrition, setNutrition }) {
  const update = (changes) => setNutrition((current) => ({ ...current, ...changes }))
  // Un objectif n'a d'intérêt que si on le voit : le fixer affiche les macros.
  const setGoal = (key) => (goal) => update(goal === null ? { [key]: null } : { [key]: goal, show: true })

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <GoalInput
          label="Calories par jour"
          unit="kcal"
          example="Aucun"
          limits={GOAL_KCAL}
          value={nutrition.goalKcal}
          onChange={setGoal('goalKcal')}
        />
        <GoalInput
          label="Protéines par jour"
          unit="g"
          example="Aucun"
          limits={GOAL_PROTEIN}
          value={nutrition.goalProtein}
          onChange={setGoal('goalProtein')}
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="mr-auto text-sm font-medium">Repas par jour</span>
        <Stepper
          value={nutrition.mealsPerDay}
          limits={MEALS_PER_DAY}
          less="Un repas par jour de moins"
          more="Un repas par jour de plus"
          onChange={(mealsPerDay) => update({ mealsPerDay })}
        >
          {nutrition.mealsPerDay}
        </Stepper>
      </div>
      <p className="mt-3 text-sm text-pretty text-doux">
        Avec un objectif de protéines, les prochains plans privilégient les recettes qui en apportent le plus par euro.
      </p>
    </>
  )
}
