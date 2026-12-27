import { useState } from 'react'
import { Search } from 'lucide-react'
import { AISLES } from '../data/options.js'
import { ingredientById } from '../utils/catalog.js'
import { Chip, Sheet } from './Controls.jsx'

const everything = [...ingredientById.values()]
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('œ', 'oe')

/** Tous les ingrédients rangés par rayon, avec une recherche. `families` : groupes à cocher d'un coup. */
export default function IngredientPicker({ open, onClose, openerId, title, intro, placeholder, chosen, onToggle, barred = false, families = [], note, done }) {
  const [search, setSearch] = useState('')
  const wanted = plain(search.trim())
  const matches = ({ name }) => plain(name).includes(wanted)
  const groups = [
    { name: 'Toute une famille', list: families.filter(matches) },
    ...AISLES.map((aisle) => ({ name: aisle, list: everything.filter((i) => i.aisle === aisle && matches(i)) })),
  ].filter(({ list }) => list.length > 0)

  return (
    <Sheet
      open={open}
      onClose={() => {
        setSearch('')
        onClose()
      }}
      openerId={openerId}
      label={title}
    >
      <h2 className="pr-12 font-display text-2xl font-extrabold">{title}</h2>
      <p className="mt-1 text-pretty text-doux">{intro}</p>
      <div className="sticky -top-9 z-10 -mx-5 bg-fond px-5 py-3">
        <label className="flex items-center gap-2.5 rounded-2xl bg-creux px-4 focus-within:outline-3 focus-within:outline-basilic">
          <Search size={19} className="shrink-0 text-doux" aria-hidden="true" />
          <span className="sr-only">Chercher un aliment</span>
          <input
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            placeholder={placeholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-doux"
          />
        </label>
      </div>
      <div className="flex flex-col gap-6 pt-1">
        {groups.map(({ name, list }) => (
          <div key={name} role="group" aria-label={name}>
            <p className="mb-2 font-medium">{name}</p>
            <div className="flex flex-wrap gap-2">
              {list.map(({ id, name }) => (
                <Chip key={id} barred={barred} checked={chosen.includes(id)} onChange={() => onToggle(id)}>
                  {name}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <p>Aucun aliment de ce nom dans les recettes.</p>}
        {note && <p className="text-sm text-pretty text-doux">{note}</p>}
      </div>
      {/* L'ombre pleine cache la liste sous le bouton, jusqu'au bord de l'écran. */}
      <div className="sticky bottom-0 -mx-5 mt-5 bg-fond px-5 pt-3 shadow-[0_3rem_0_var(--color-fond)]">
        <button type="button" onClick={onClose} className="touche min-h-14 w-full rounded-2xl bg-basilic text-lg font-semibold text-white">
          {done}
        </button>
      </div>
    </Sheet>
  )
}
