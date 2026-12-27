import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../utils/clipboard.js'
import { formatEuros, formatQty, shoppingListText } from '../utils/format.js'
import { groupByAisle } from '../utils/planner.js'

function Item({ item, checked, onToggle }) {
  const { ingredient, qty, packs, cost } = item
  return (
    <li>
      <label className="flex min-h-14 items-center gap-3 py-2">
        <input type="checkbox" checked={checked} onChange={onToggle} className="peer sr-only" />
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-md border-2 border-doux/50 text-transparent peer-checked:border-basilic peer-checked:bg-basilic peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic"
        >
          <Check size={18} strokeWidth={3} />
        </span>
        <span className={`min-w-0 flex-1 ${checked ? 'text-doux line-through' : ''}`}>
          <span className="block font-semibold">{ingredient.name}</span>
          <span className="block text-sm text-doux">
            <span className={packs > 1 ? 'font-bold text-encre' : ''}>{packs} ×</span> {ingredient.pack.label},{' '}
            <span className="whitespace-nowrap">besoin de {formatQty(qty, ingredient.unit)}</span>
          </span>
        </span>
        <span className={`shrink-0 tabular-nums ${checked ? 'text-doux' : 'font-semibold'}`}>{formatEuros(cost)}</span>
      </label>
    </li>
  )
}

export default function ShoppingList({ summary, storeId, meals, people, isChecked, onToggle }) {
  const { items, total } = summary
  const [copyState, setCopyState] = useState('idle')

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2500)
    return () => clearTimeout(timer)
  }, [copyState])

  const copy = async () => {
    const done = await copyText(shoppingListText({ items, total, storeId, meals, people }))
    setCopyState(done ? 'done' : 'failed')
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-basilic font-semibold text-basilic sm:w-auto sm:px-6"
      >
        {copyState === 'done' ? <Check size={19} aria-hidden="true" /> : <Copy size={19} aria-hidden="true" />}
        <span aria-live="polite">
          {{ idle: 'Copier la liste', done: 'Liste copiée', failed: 'Copie refusée par le navigateur' }[copyState]}
        </span>
      </button>

      <div className="mt-5 flex flex-col gap-6">
        {groupByAisle(items).map(({ aisle, items: aisleItems }) => (
          <section key={aisle} aria-label={aisle}>
            <h2 className="mb-2 flex items-baseline justify-between font-display text-lg font-bold">
              {aisle}
              <span className="text-sm font-medium tabular-nums text-doux">
                {formatEuros(aisleItems.reduce((sum, i) => sum + i.cost, 0))}
              </span>
            </h2>
            <ul className="divide-y divide-trait rounded-xl bg-white px-4">
              {aisleItems.map((item) => (
                <Item key={item.ingredient.id} item={item} checked={isChecked(item)} onToggle={() => onToggle(item)} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-6 text-sm text-pretty text-doux">
        Prix estimés, à vérifier en rayon. Le sel et le poivre ne sont pas comptés.
      </p>
    </>
  )
}
