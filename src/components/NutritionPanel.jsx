import { formatInteger, plural } from '../utils/format.js'
import { averageMacros, scaleMacros } from '../utils/nutrition.js'
import { Fold, ProgressBar, Switch } from './Controls.jsx'
import NutritionSettings from './NutritionSettings.jsx'

const COLUMNS = [
  { key: 'kcal', label: 'kcal' },
  { key: 'protein', label: 'Protéines', unit: ' g' },
  { key: 'carbs', label: 'Glucides', unit: ' g' },
  { key: 'fat', label: 'Lipides', unit: ' g' },
]

function Goal({ label, value, goal, unit }) {
  const percent = Math.round((value / goal) * 100)
  const text = `${formatInteger(value)} sur ${formatInteger(goal)} ${unit}`
  return (
    <div>
      <p className="mb-1.5 flex justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-doux">
          {text} <strong className="text-encre">({percent} %)</strong>
        </span>
      </p>
      <ProgressBar label={`Objectif ${label.toLowerCase()}`} percent={percent} valueText={`${text}, ${percent} %`} />
    </div>
  )
}

export default function NutritionPanel({ meals, nutrition, setNutrition }) {
  const { show, mealsPerDay, goalKcal, goalProtein } = nutrition
  const perMeal = averageMacros(meals)
  const perDay = scaleMacros(perMeal, mealsPerDay)
  const rows = [
    { label: 'Par repas', macros: perMeal },
    { label: 'Par jour', macros: perDay },
  ]

  return (
    <section aria-label="Nutrition" className="mb-3 rounded-xl bg-white">
      <div className="px-4 py-1.5">
        <Switch checked={show} onChange={(on) => setNutrition((current) => ({ ...current, show: on }))}>
          Afficher les macros
        </Switch>
      </div>
      {show && (
        <>
          <div className="border-t border-trait px-4 py-3">
            <table className="w-full table-fixed text-right tabular-nums">
              <caption className="pb-2 text-left text-sm text-doux">
                Moyenne par personne, {plural(mealsPerDay, 'repas')} par jour
              </caption>
              <thead>
                <tr className="text-xs text-doux">
                  <td />
                  {COLUMNS.map(({ key, label }) => (
                    <th key={key} scope="col" className="pb-1 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ label, macros }) => (
                  <tr key={label}>
                    <th scope="row" className="py-0.5 text-left text-sm font-medium">
                      {label}
                    </th>
                    {COLUMNS.map(({ key, unit = '' }) => (
                      <td key={key} className="font-display font-bold whitespace-nowrap">
                        {formatInteger(macros[key])}
                        {unit}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {(goalKcal !== null || goalProtein !== null) && (
              <div className="mt-4 flex flex-col gap-3">
                {goalKcal !== null && <Goal label="Calories" value={perDay.kcal} goal={goalKcal} unit="kcal" />}
                {goalProtein !== null && <Goal label="Protéines" value={perDay.protein} goal={goalProtein} unit="g" />}
              </div>
            )}
          </div>
          <div className="border-t border-trait">
            <Fold title="Mes objectifs" aside={goalKcal === null && goalProtein === null ? 'Facultatif' : null}>
              <NutritionSettings nutrition={nutrition} setNutrition={setNutrition} />
            </Fold>
          </div>
        </>
      )}
    </section>
  )
}
