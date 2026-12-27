import { ChevronDown, Clock, RefreshCw } from 'lucide-react'
import { FILTERS, PORTIONS } from '../data/options.js'
import { formatInteger, formatQty, plural } from '../utils/format.js'
import { macrosOf } from '../utils/nutrition.js'
import { ingredientById, portionCost } from '../utils/planner.js'
import { Stepper } from './Controls.jsx'
import Price from './Price.jsx'

const SHORT_TAGS = { proteine: 'Protéines', vegetarien: 'Végétarien', rapide: 'Rapide' }

function Macros({ recipeId }) {
  const { kcal, protein, carbs, fat } = macrosOf(recipeId)
  const grams = [
    ['P', 'Protéines', protein],
    ['G', 'Glucides', carbs],
    ['L', 'Lipides', fat],
  ]
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 text-sm tabular-nums">
      <strong>{formatInteger(kcal)} kcal</strong>
      {grams.map(([letter, name, value]) => (
        <span key={letter}>
          <span aria-hidden="true" className="font-semibold text-basilic">
            {letter}
          </span>
          <span className="sr-only">{name}</span> {formatInteger(value)} g
        </span>
      ))}
    </p>
  )
}

export default function RecipeCard({ recipe, portions, people, market, showMacros, notice, onPortions, onReplace }) {
  const meals = portions / people
  // Les blocs portent l'id de la recette en clé pour repartir de zéro à chaque remplacement ;
  // les boutons n'en ont pas, ils gardent donc le focus.
  return (
    <li className="rounded-xl bg-white p-4">
      <div key={`titre-${recipe.id}`} className="animate-arrivee flex items-start justify-between gap-3">
        <h2 className="font-display text-lg font-bold leading-snug text-balance">{recipe.name}</h2>
        <div className="shrink-0 text-right">
          <Price cents={portionCost(recipe, market)} />
          <p className="mt-0.5 text-xs text-doux">la portion</p>
        </div>
      </div>

      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-doux">
        <span className="flex items-center gap-1">
          <Clock size={15} aria-hidden="true" />
          {recipe.time} min
        </span>
        {FILTERS.filter((f) => recipe.tags.includes(f.id)).map((f) => (
          <span key={f.id}>{SHORT_TAGS[f.id]}</span>
        ))}
      </p>

      {showMacros && <Macros recipeId={recipe.id} />}

      <div role="group" aria-label={`Portions de ${recipe.name}`} className="mt-3 flex items-center gap-2.5">
        <Stepper value={portions} limits={PORTIONS} less="Une portion de moins" more="Une portion de plus" onChange={onPortions}>
          {plural(portions, 'portion')}
        </Stepper>
        {meals > 1 && Number.isInteger(meals) && (
          <span className="text-sm leading-tight text-balance text-doux">
            soit {meals} repas{people > 1 && ` pour ${people}`}
          </span>
        )}
      </div>

      {/* Le bouton est posé à droite du résumé, hors de <details>, pour rester un vrai bouton. */}
      <div className="relative mt-2">
        <details key={recipe.id} className="group">
          <summary className="flex min-h-11 w-fit list-none items-center gap-1.5 rounded-lg pr-2 font-semibold [&::-webkit-details-marker]:hidden">
            Voir la recette
            <ChevronDown size={18} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <p className="mt-2 border-t border-trait pt-3 font-semibold">Pour {plural(portions, 'portion')}</p>
          <ul className="mt-1 text-[0.95rem]">
            {recipe.ingredients.map(({ id, qty }) => {
              const { name, unit } = ingredientById.get(id)
              return (
                <li key={id} className="flex justify-between gap-3 py-0.5">
                  <span>{name}</span>
                  <span className="shrink-0 tabular-nums text-doux">{formatQty(qty * portions, unit)}</span>
                </li>
              )
            })}
          </ul>
          <ol className="mt-3 list-decimal space-y-1.5 border-t border-trait pt-3 pl-5 text-[0.95rem] marker:font-semibold marker:text-basilic">
            {recipe.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
        <button
          type="button"
          onClick={onReplace}
          aria-label={`Remplacer ${recipe.name}`}
          className="absolute top-0 right-0 flex min-h-11 items-center gap-1.5 rounded-lg bg-basilic-clair px-3 font-semibold text-basilic"
        >
          <RefreshCw size={17} aria-hidden="true" />
          Remplacer
        </button>
      </div>

      <p role="status" className={notice?.refused ? 'mt-3 text-sm text-alerte' : 'sr-only'}>
        {notice?.text}
      </p>
    </li>
  )
}
