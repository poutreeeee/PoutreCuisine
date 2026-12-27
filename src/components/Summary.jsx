import { TriangleAlert } from 'lucide-react'
import { storeName } from '../data/options.js'
import { formatEuros, plural } from '../utils/format.js'
import { ProgressBar } from './Controls.jsx'
import Price from './Price.jsx'

function OverBudget({ summary, plan, budget, extrasCents }) {
  // minCost n'est connu que si rien (stock, prix, portions) n'a changé depuis la génération.
  if (plan.minCost === null) {
    return (
      <>
        <strong>Le budget est dépassé.</strong> Retire des portions, remplace une recette ou génère un nouveau plan.
      </>
    )
  }
  return (
    <>
      <strong>{formatEuros(budget)} ne suffisent pas.</strong> Pour {plan.meals.length} repas de{' '}
      {plural(plan.people, 'personne')} chez {storeName(plan.storeId)}, il faut au moins{' '}
      {formatEuros(plan.minCost + extrasCents)}
      {extrasCents > 0 && ', articles hors repas compris'}.{' '}
      {summary.total === plan.minCost ? 'Voici le panier le moins cher.' : 'Ton panier actuel dépasse ce minimum.'}
    </>
  )
}

export default function Summary({ ref, summary, plan, budget, total, extrasCents }) {
  const { perPortion, portions, savings } = summary
  const over = total > budget
  const percent = Math.round((total / budget) * 100)

  return (
    <section ref={ref} aria-label="Budget" className="px-5 pt-3">
      {over && (
        <div role="alert" className="mb-4 flex gap-3 rounded-xl bg-alerte-clair p-4 text-alerte">
          <TriangleAlert size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-pretty">
            <OverBudget summary={summary} plan={plan} budget={budget} extrasCents={extrasCents} />
          </p>
        </div>
      )}

      <div className="rounded-xl bg-white p-4">
        <div className="mb-4 flex items-end justify-between gap-3" aria-live="polite">
          <Price cents={total} size="lg" />
          <p className="pb-1 text-right text-doux">
            sur {formatEuros(budget)}
            <br />
            <strong className={over ? 'text-alerte' : 'text-basilic'}>
              {over ? `${formatEuros(total - budget)} de trop` : `reste ${formatEuros(budget - total)}`}
            </strong>
          </p>
        </div>

        <ProgressBar label="Budget utilisé" percent={percent} valueText={`${percent} % du budget`} alert={over} />
        {extrasCents > 0 && (
          <p className="mt-2 text-sm text-doux">Dont {formatEuros(extrasCents)} d'articles hors repas.</p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-doux">Coût moyen par repas</dt>
            <dd className="font-display text-xl font-bold tabular-nums">
              {formatEuros(Math.round((summary.total * plan.people) / portions))}
            </dd>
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
