import { motion } from 'motion/react'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { BUDGET, storeName } from '../data/options.js'
import { formatEuros, plural } from '../utils/format.js'
import { glide, ProgressBar, snap } from './Controls.jsx'
import Price from './Price.jsx'

function OverBudget({ plan, budget, total, extrasCents, onBudget }) {
  // Le plus petit budget rond qui paie le panier affiché.
  const enough = Math.ceil(total / 100)
  // minCost n'est connu que si rien (stock, prix, portions) n'a changé depuis la composition.
  const isCheapest = plan.minCost !== null && total === plan.minCost + extrasCents
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={glide}
      className="mt-4 rounded-2xl bg-alerte-clair p-4 text-alerte"
    >
      <p className="flex gap-3 text-pretty">
        <TriangleAlert size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          {isCheapest ? (
            <>
              <strong>{formatEuros(budget)} ne suffisent pas</strong> pour {plan.meals.length} repas
              {plan.people > 1 && ` de ${plural(plan.people, 'personne')}`}
              {plan.needs && ' qui couvrent tes besoins'}. Voici le menu le moins cher que j'ai trouvé
              {extrasCents > 0 && ', articles hors repas compris'}.
            </>
          ) : (
            <>
              <strong>Le budget est dépassé.</strong> Remplace un plat, retire des portions ou augmente le budget.
            </>
          )}
        </span>
      </p>
      {enough <= BUDGET.max && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={snap}
          onClick={() => onBudget(enough)}
          className="mt-3 min-h-12 w-full rounded-xl bg-alerte font-semibold text-white"
        >
          Passer le budget à {enough} €
        </motion.button>
      )}
    </motion.div>
  )
}

/** Haut du plan : le ticket de caisse, ce qu'il en reste et ce que coûte vraiment chaque portion. */
export default function Summary({ summary, plan, budget, total, extrasCents, onBack, onBudget }) {
  const { perPortion, leftovers, savings } = summary
  const over = total > budget
  const percent = Math.round((total / budget) * 100)
  const stats = [
    { value: perPortion, label: 'prix moyen par portion' },
    { value: leftovers, label: 'restent dans tes placards' },
    { value: savings, label: 'économisés en partageant les paquets' },
  ]

  return (
    <section
      aria-label="Budget"
      className="sur-foret rounded-b-[2rem] bg-foret px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-5 text-white lg:sticky lg:top-6 lg:my-6 lg:rounded-[2rem] lg:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-etiquette">
          <ArrowLeft size={20} aria-hidden="true" />
          Modifier
        </button>
        <h1 className="text-right font-display font-bold text-balance">
          {plural(plan.days, 'jour')} chez {storeName(plan.storeId)}
        </h1>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3" aria-live="polite">
        <Price cents={total} size="lg" />
        <p className="pb-1 text-right text-white/85">
          sur {formatEuros(budget)}
          <br />
          <strong className={over ? 'text-[#ffb4a8]' : 'text-white'}>
            {over ? `${formatEuros(total - budget)} de trop` : `reste ${formatEuros(budget - total)}`}
          </strong>
        </p>
      </div>

      <ProgressBar
        label="Budget utilisé"
        percent={percent}
        valueText={`${percent} % du budget`}
        color={over ? 'bg-[#ff7a66]' : 'bg-etiquette'}
        track="bg-white/16"
        className="mt-4 h-3"
      />
      {extrasCents > 0 && <p className="mt-2 text-sm text-white/85">Dont {formatEuros(extrasCents)} d'articles hors repas.</p>}
      {over && <OverBudget plan={plan} budget={budget} total={total} extrasCents={extrasCents} onBudget={onBudget} />}

      <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-white/16 pt-4">
        {stats.map(({ value, label }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-0.5 text-[0.8rem] leading-snug text-balance text-white/85">{label}</dt>
            <dd className="font-display text-xl leading-tight font-bold tabular-nums">{formatEuros(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
