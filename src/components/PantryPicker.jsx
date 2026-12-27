import { useState } from 'react'
import { AISLES, STAPLES } from '../data/options.js'
import { ingredientById } from '../utils/catalog.js'
import { Chip } from './Controls.jsx'

const everything = [...ingredientById.values()]

export default function PantryPicker({ pantry, onToggle }) {
  const [showAll, setShowAll] = useState(false)
  // Une pastille décochée reste affichée jusqu'à la prochaine ouverture.
  const [firstShown] = useState(() => new Set([...STAPLES, ...pantry]))
  const shortList = [...new Set([...firstShown, ...pantry])].map((id) => ingredientById.get(id))

  const chips = (ingredients) => (
    <div className="flex flex-wrap gap-2">
      {ingredients.map(({ id, name }) => (
        <Chip key={id} checked={pantry.includes(id)} onChange={() => onToggle(id)}>
          {name}
        </Chip>
      ))}
    </div>
  )

  return (
    <>
      <p className="mb-3 text-sm text-pretty text-doux">
        Coche ce que tu as déjà en quantité suffisante : ce ne sera ni acheté ni compté dans le budget.
      </p>
      {showAll ? (
        <div className="flex flex-col gap-4">
          {AISLES.map((aisle) => ({ aisle, list: everything.filter((i) => i.aisle === aisle) }))
            .filter(({ list }) => list.length > 0)
            .map(({ aisle, list }) => (
              <div key={aisle} role="group" aria-label={aisle}>
                <p className="mb-2 text-sm font-semibold">{aisle}</p>
                {chips(list)}
              </div>
            ))}
        </div>
      ) : (
        chips(shortList)
      )}
      <button
        type="button"
        onClick={() => setShowAll(!showAll)}
        className="mt-3 min-h-11 font-semibold text-basilic underline underline-offset-4"
      >
        {showAll ? 'Voir seulement les plus courants' : 'Voir tous les ingrédients'}
      </button>
    </>
  )
}
