import { formatEuros } from '../utils/format.js'

const SIZES = {
  sm: 'text-xl px-2 py-0.5',
  lg: 'text-5xl px-3 py-1',
}

/** Prix écrit comme une étiquette de rayon : 12€40, centimes en exposant. */
export default function Price({ cents, size = 'sm' }) {
  const euros = Math.floor(cents / 100)
  const rest = String(cents % 100).padStart(2, '0')
  return (
    <span className={`inline-flex items-start rounded-md bg-etiquette font-display font-extrabold leading-none tabular-nums ${SIZES[size]}`}>
      <span className="sr-only">{formatEuros(cents)}</span>
      <span aria-hidden="true">{euros}</span>
      <span aria-hidden="true" className="ml-px mt-[0.08em] text-[0.5em]">
        €{rest}
      </span>
    </span>
  )
}
