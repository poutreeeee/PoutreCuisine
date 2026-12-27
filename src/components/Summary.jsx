import { TriangleAlert } from 'lucide-react'
import { storeName } from '../data/options.js'
import { formatEuros, plural } from '../utils/format.js'
import Price from './Price.jsx'

export default function Summary({ summary, plan }) {
  const { total, perMeal, perPortion, savings } = summary
  const budget = Math.round(plan.budget * 100)
  const over = total > budget
  const percent = Math.round((total / budget) * 100)

  return (
    <section aria-label="Budget" className="px-5 pt-3">
      {over && (
        <div role="alert" className="mb-4 flex gap-3 rounded-xl bg-alerte-clair p-4 text-alerte">
          <TriangleAlert size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-pretty">
            {plan.minCost === null ? (
              // Le plan tenait dans le budget quand il a été généré.
              'Les prix ont été mis à jour et ce plan dépasse maintenant ton budget. Génère un nouveau plan.'
            ) : (
              <>
                <strong>{formatEuros(budget)} ne suffisent pas.</strong> Pour {plan.recipeIds.length} repas de{' '}
                {plural(plan.people, 'personne')} chez {storeName(plan.storeId)}, il faut au moins {formatEuros(plan.minCost)}.{' '}
                {total === plan.minCost ? 'Voici le panier le moins cher.' : 'Ton panier actuel dépasse ce minimum.'}
              </>
            )}
          </p>
        </div>
      )}

      <div className="rounded-xl bg-white p-4">
        <div className="flex items-end justify-between gap-3" aria-live="polite">
          <Price cents={total} size="lg" />
          <p className="pb-1 text-right text-doux">
            sur {formatEuros(budget)}
            <br />
            <strong className={over ? 'text-alerte' : 'text-basilic'}>
              {over ? `${formatEuros(total - budget)} de trop` : `reste ${formatEuros(budget - total)}`}
            </strong>
          </p>
        </div>

        <div
          role="progressbar"
          aria-label="Budget utilisé"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(percent, 100)}
          aria-valuetext={`${percent} % du budget`}
          className="mt-4 h-3 overflow-hidden rounded-full bg-trait"
        >
          <div
            style={{ width: `${Math.min(percent, 100)}%` }}
            className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${over ? 'bg-alerte' : 'bg-basilic'}`}
          />
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-doux">Coût moyen par repas</dt>
            <dd className="font-display text-xl font-bold tabular-nums">{formatEuros(perMeal)}</dd>
            {plan.people > 1 && <dd className="text-sm text-doux">soit {formatEuros(perPortion)} par personne</dd>}
          </div>
          <div>
            <dt className="text-sm text-doux">Économie estimée</dt>
            <dd className="font-display text-xl font-bold tabular-nums">{formatEuros(savings)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-sm text-pretty text-doux">
          L'économie vient des ingrédients partagés, par rapport à des courses faites recette par recette.
        </p>
      </div>
    </section>
  )
}
