import { useState } from 'react'
import { AISLES } from '../data/options.js'
import { ingredientById } from '../utils/catalog.js'
import { plain } from '../utils/format.js'
import { Chip, SearchField, Sheet } from './Controls.jsx'

const everything = [...ingredientById.values()]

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
        <SearchField label="Chercher un aliment" placeholder={placeholder} value={search} onChange={setSearch} />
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
