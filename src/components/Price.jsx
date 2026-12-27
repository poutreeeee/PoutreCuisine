import { formatEuros } from '../utils/format.js'
import { Rolling } from './Controls.jsx'

/** Prix écrit comme une étiquette de rayon : 12€40, centimes en exposant. En grand, les chiffres roulent. */
export default function Price({ cents, size = 'sm' }) {
  const euros = String(Math.floor(cents / 100))
  const rest = String(cents % 100).padStart(2, '0')
  const large = size === 'lg'
  return (
    <span
      className={`inline-flex items-start bg-etiquette font-display font-extrabold leading-none text-encre tabular-nums ${
        large ? 'rounded-xl px-3.5 py-1 text-[3.4rem]' : 'rounded-md px-2 py-0.5 text-xl'
      }`}
    >
      <span className="sr-only">{formatEuros(cents)}</span>
      {large ? <Rolling text={euros} /> : <span aria-hidden="true">{euros}</span>}
      <span aria-hidden="true" className="ml-px mt-[0.08em] inline-flex text-[0.5em]">
        €{large ? <Rolling text={rest} /> : rest}
      </span>
    </span>
  )
}
