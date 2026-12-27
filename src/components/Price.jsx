import { formatEuros } from '../utils/format.js'
import { Rolling } from './Controls.jsx'

/** Prix écrit comme une étiquette de rayon : 12€40, centimes en exposant. Les chiffres roulent. */
export default function Price({ cents }) {
  return (
    <span className="inline-flex items-start rounded-lg bg-etiquette px-2.5 py-0.5 font-display text-[2.6rem] leading-none font-extrabold text-encre">
      <span className="sr-only">{formatEuros(cents)}</span>
      <Rolling text={String(Math.floor(cents / 100))} />
      <span aria-hidden="true" className="ml-px mt-[0.08em] inline-flex text-[0.5em]">
        €<Rolling text={String(cents % 100).padStart(2, '0')} />
      </span>
    </span>
  )
}
