import { useState } from 'react'
import { formatQty } from '../utils/format.js'
import { leftoversOf } from '../utils/leftovers.js'
import { Chip, Sheet } from './Controls.jsx'

/** Le tri des restes. `onEnd(gardés, vus)` : identifiants cochés, et tous ceux qui étaient proposés. */
function Leftovers({ bought, isSure, stock, onEnd }) {
  const [list] = useState(() => leftoversOf(bought, stock))
  const [kept, setKept] = useState(() => list.filter((l) => l.likely && (isSure || l.left === null)).map((l) => l.ingredient.id))
  const toggle = (id) => setKept((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const ids = list.map((l) => l.ingredient.id)
  return (
    <>
      <h2 className="pr-12 font-display text-2xl font-extrabold">Finir ma semaine</h2>
      {list.length > 0 && (
        <>
          <p className="mt-1 text-pretty text-doux">Coche ce qu'il te reste en quantité suffisante. Ça ira dans ton frigo, et ton prochain menu coûtera moins cher.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {list.map(({ ingredient: { id, name, unit }, left }) => (
              <Chip key={id} checked={kept.includes(id)} onChange={() => toggle(id)}>
                <span>
                  {name}
                  {left > 0 && <span className="text-sm font-normal opacity-80"> ≈ {formatQty(roughly(left), unit)}</span>}
                </span>
              </Chip>
            ))}
          </div>
        </>
      )}
      <p className="mt-5 text-sm text-pretty text-doux">
        Le menu, les articles ajoutés et les cases cochées seront effacés. Tes favoris, tes prix, tes goûts et ton bilan restent.
      </p>
      <div className="sticky bottom-0 -mx-5 mt-5 flex flex-col gap-1 bg-fond px-5 pt-3 shadow-[0_3rem_0_var(--color-fond)]">
        <button type="button" onClick={() => onEnd(kept, ids)} className="touche min-h-14 w-full rounded-2xl bg-basilic text-lg font-semibold text-white">
          {list.length > 0 ? 'Ranger et finir ma semaine' : 'Finir ma semaine'}
        </button>
        {list.length > 0 && (
          <button type="button" onClick={() => onEnd([], [])} className="min-h-12 w-full rounded-lg font-semibold text-doux">
            Finir sans toucher à mon frigo
          </button>
        )}
      </div>
    </>
  )
}

/** Une estimation n'a pas besoin d'être au gramme. */
const roughly = (qty) => (qty >= 20 ? Math.round(qty / 10) * 10 : Math.round(qty * 2) / 2)

/** Bas du menu : clore la semaine et garder ses restes. `items` : ce qui a été acheté. */
export default function EndWeek({ open, setOpen, items, stock, isBought, onEnd }) {
  const checked = items.filter(isBought)
  // Aucune case cochée : les courses ont pu être faites sans la liste. On propose tout, sans rien supposer.
  const isSure = checked.length > 0
  return (
    <>
      <button id="finir-semaine" type="button" onClick={() => setOpen(true)} className="mx-auto mt-6 flex min-h-12 items-center rounded-lg px-4 font-semibold text-doux">
        Finir ma semaine
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} openerId="finir-semaine" label="Finir ma semaine">
        <Leftovers bought={isSure ? checked : items} isSure={isSure} stock={stock} onEnd={onEnd} />
      </Sheet>
    </>
  )
}
