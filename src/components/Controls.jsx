import { ChevronDown, Minus, Plus } from 'lucide-react'

const FOCUS_RING =
  'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic'

/** Case à cocher présentée comme une pastille. */
export function Chip({ checked, onChange, children }) {
  return (
    <label className="relative">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={`flex min-h-11 items-center rounded-full border-2 border-trait bg-white px-4 font-medium peer-checked:border-basilic peer-checked:bg-basilic peer-checked:text-white ${FOCUS_RING}`}
      >
        {children}
      </span>
    </label>
  )
}

export function Switch({ checked, onChange, children }) {
  return (
    <label className="relative flex min-h-11 items-center justify-between gap-3 font-semibold">
      {children}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full bg-doux/50 p-0.5 transition-colors before:size-6 before:rounded-full before:bg-white before:transition-transform peer-checked:bg-basilic peer-checked:before:translate-x-5 motion-reduce:transition-none motion-reduce:before:transition-none ${FOCUS_RING}`}
      />
    </label>
  )
}

function StepButton({ label, icon: Icon, atLimit, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={atLimit}
      onClick={atLimit ? undefined : onClick}
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${atLimit ? 'text-doux/40' : 'bg-basilic-clair text-basilic'}`}
    >
      <Icon size={21} strokeWidth={2.5} aria-hidden="true" />
    </button>
  )
}

/** Boutons − / + autour d'une valeur. `less` et `more` décrivent chaque bouton aux lecteurs d'écran. */
export function Stepper({ value, limits, onChange, less, more, children }) {
  return (
    <>
      <StepButton label={less} icon={Minus} atLimit={value <= limits.min} onClick={() => onChange(value - 1)} />
      <output className="font-display font-bold whitespace-nowrap tabular-nums">{children}</output>
      <StepButton label={more} icon={Plus} atLimit={value >= limits.max} onClick={() => onChange(value + 1)} />
    </>
  )
}

/** Bloc repliable. */
export function Fold({ title, aside, id, children }) {
  return (
    <details className="group rounded-xl bg-white">
      <summary
        id={id}
        className="flex min-h-14 list-none items-center gap-2 rounded-xl px-4 py-2 [&::-webkit-details-marker]:hidden"
      >
        <span className="font-display text-lg font-bold">{title}</span>
        <span className="ml-auto text-right text-sm text-doux">{aside}</span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className="shrink-0 text-doux transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  )
}

export function ProgressBar({ label, percent, valueText, alert = false }) {
  const width = Math.min(percent, 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={valueText}
      className="h-3 overflow-hidden rounded-full bg-trait"
    >
      <div
        style={{ width: `${width}%` }}
        className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${alert ? 'bg-alerte' : 'bg-basilic'}`}
      />
    </div>
  )
}
