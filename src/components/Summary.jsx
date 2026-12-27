import { useId, useState } from 'react'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import { BUDGET, storeName } from '../data/options.js'
import { formatEuros, plural } from '../utils/format.js'
import { ProgressBar, Reveal } from './Controls.jsx'
import Price from './Price.jsx'

function OverBudget({ plan, budget, total, extrasCents, onBudget }) {
  // Le plus petit budget rond qui paie le panier affiché.
  const enough = Math.ceil(total / 100)
  // minCost n'est connu que si rien (stock, prix, assiettes) n'a changé depuis la composition.
  const isCheapest = plan.minCost !== null && total === plan.minCost + extrasCents
  return (
    <div role="alert" className="mt-3 animate-apparait">
      <p className="text-pretty text-alerte">
        {isCheapest ? (
          <>
            <strong>{formatEuros(budget)} ne suffisent pas</strong> pour {plan.meals.length} repas
            {plan.people > 1 && ` de ${plural(plan.people, 'personne')}`}
            {plan.needs && ' qui couvrent tes besoins'}. Voici le menu le moins cher que j'ai trouvé
            {extrasCents > 0 && ', articles hors repas compris'}.
          </>
        ) : (
          <>
            <strong>{formatEuros(total - budget)} de trop.</strong> Change un plat ou augmente le budget.
          </>
        )}
      </p>
      {enough <= BUDGET.max && (
        <button type="button" onClick={() => onBudget(enough)} className="touche mt-2 min-h-11 rounded-full bg-alerte px-5 font-semibold text-white">
          Passer à {enough} €
        </button>
      )}
    </div>
  )
}

/** Haut du plan : le total du ticket, et le détail pour qui le demande. */
export default function Summary({ summary, plan, budget, total, extrasCents, onBack, onBudget }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const over = total > budget
  const percent = Math.round((total / budget) * 100)
  const details = [
    { label: 'Un repas revient en moyenne à', value: summary.perPlate },
    { label: 'Restera dans tes placards', value: summary.leftovers },
    { label: 'Économisés en partageant les paquets', value: summary.savings },
    ...(extrasCents > 0 ? [{ label: 'Articles hors repas', value: extrasCents }] : []),
  ]

  return (
    <header className="pt-[max(0.25rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="-ml-2 flex min-h-12 items-center gap-1.5 rounded-lg px-2 font-semibold text-basilic">
          <ArrowLeft size={20} aria-hidden="true" />
          Réglages
        </button>
        <h1 className="text-right font-medium text-doux">
          {plural(plan.days, 'jour')} chez {storeName(plan.storeId)}
        </h1>
      </div>

      <section aria-label="Budget">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} className="mt-1 flex w-full items-center gap-3 rounded-lg text-left">
          <Price cents={total} />
          <span className="flex-1 leading-snug text-doux" aria-live="polite">
            sur {formatEuros(budget)}
            <br />
            <span className={over ? 'font-semibold text-alerte' : 'text-encre'}>
              {over ? `${formatEuros(total - budget)} de trop` : `reste ${formatEuros(budget - total)}`}
            </span>
          </span>
          <span className="sr-only">Détail</span>
          <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-doux transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
        <ProgressBar label="Budget utilisé" percent={percent} valueText={`${percent} % du budget`} color={over ? 'bg-alerte' : 'bg-basilic'} className="mt-3 h-1" />
        {over && <OverBudget plan={plan} budget={budget} total={total} extrasCents={extrasCents} onBudget={onBudget} />}
        <Reveal id={panelId} open={open}>
          <dl className="pt-3 pb-1">
            {details.map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-4 py-1.5">
                <dt className="text-doux">{label}</dt>
                <dd className="font-semibold tabular-nums">{formatEuros(value)}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>
    </header>
  )
}
