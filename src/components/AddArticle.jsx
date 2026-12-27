import { useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { AISLES } from '../data/options.js'
import { parsePrice } from '../utils/shopping.js'

const FIELD = 'min-h-12 w-full min-w-0 rounded-lg border-2 border-trait bg-white px-3 text-base'

export default function AddArticle({ onAdd }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [aisle, setAisle] = useState('Divers')
  // { error: bool, text } affiché sous le formulaire
  const [message, setMessage] = useState(null)
  const nameRef = useRef(null)
  const priceRef = useRef(null)

  const submit = (event) => {
    event.preventDefault()
    const cents = price.trim() === '' ? null : parsePrice(price)
    if (name.trim() === '') {
      setMessage({ error: true, text: "Écris le nom de l'article." })
    } else if (price.trim() !== '' && cents === null) {
      setMessage({ error: true, text: 'Prix non reconnu. Exemple : 2,49' })
      return priceRef.current.focus()
    } else {
      onAdd({ name: name.trim(), aisle, cents })
      setMessage({ error: false, text: `Ajouté : ${name.trim()} (${aisle}).` })
      setName('')
      setPrice('')
    }
    // Prêt pour l'article suivant.
    nameRef.current.focus()
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-2 rounded-2xl bg-white px-4 font-semibold text-basilic"
      >
        <Plus size={20} aria-hidden="true" />
        Ajouter un article
      </button>
    )
  }

  return (
    <form onSubmit={submit} aria-label="Ajouter un article" className="rounded-2xl bg-white p-4">
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Article</span>
        <input
          ref={nameRef}
          type="text"
          autoFocus
          autoComplete="off"
          enterKeyHint="done"
          maxLength={60}
          placeholder="Lessive, eau, snacks…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${FIELD} placeholder:text-doux`}
        />
      </label>
      <div className="mt-3 grid grid-cols-[2fr_3fr] gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Prix (facultatif)</span>
          <input
            ref={priceRef}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00 €"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={`${FIELD} placeholder:text-doux`}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Rayon</span>
          <select value={aisle} onChange={(e) => setAisle(e.target.value)} className={FIELD}>
            {AISLES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      <p role="status" className={`text-sm ${message ? 'mt-3' : ''} ${message?.error ? 'text-alerte' : 'text-basilic'}`}>
        {message?.text}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="submit" className="min-h-12 flex-1 rounded-xl bg-basilic font-semibold text-white active:bg-encre">
          Ajouter
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setMessage(null)
          }}
          className="min-h-12 rounded-lg px-4 font-semibold text-basilic"
        >
          Fermer
        </button>
      </div>
    </form>
  )
}
