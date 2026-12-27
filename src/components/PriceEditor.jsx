import { useId, useState } from 'react'
import { parsePrice } from '../utils/shopping.js'

const asText = (cents) => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','))

/**
 * Correction d'un prix, ouverte sous la ligne concernée.
 * `optional` : un champ vide enregistre « pas de prix ». `children` : autres actions sur l'article.
 */
export default function PriceEditor({ label, cents, optional = false, onSave, onCancel, children }) {
  const inputId = useId()
  const [text, setText] = useState(asText(cents))
  const [invalid, setInvalid] = useState(false)

  const submit = (event) => {
    event.preventDefault()
    if (optional && text.trim() === '') return onSave(null)
    const price = parsePrice(text)
    if (price === null) return setInvalid(true)
    onSave(price)
  }

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onCancel()} className="mb-3 rounded-lg bg-fond p-3">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-lg border-2 border-trait bg-white px-3 focus-within:border-basilic">
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            value={text}
            aria-invalid={invalid}
            onChange={(e) => {
              setText(e.target.value)
              setInvalid(false)
            }}
            onFocus={(e) => e.target.select()}
            className="min-h-11 w-full min-w-0 bg-transparent text-base tabular-nums outline-none"
          />
          <span aria-hidden="true">€</span>
        </div>
        <button type="submit" className="min-h-12 rounded-lg bg-basilic px-4 font-semibold text-white active:bg-encre">
          Enregistrer
        </button>
      </div>
      {invalid && (
        <p role="alert" className="mt-2 text-sm text-alerte">
          Prix non reconnu. Exemple : 2,49
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-x-5">
        {children}
        <button type="button" onClick={onCancel} className="min-h-11 font-semibold text-doux">
          Annuler
        </button>
      </div>
    </form>
  )
}
