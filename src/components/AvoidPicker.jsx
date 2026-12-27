import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, X } from 'lucide-react'
import { AISLES, FAMILIES } from '../data/options.js'
import { ingredientById } from '../utils/catalog.js'
import { plural } from '../utils/format.js'
import { Chip, Rolling, Sheet, snap } from './Controls.jsx'

const everything = [...ingredientById.values()]
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('œ', 'oe')
export const avoidName = (id) => (FAMILIES.find((f) => f.id === id) ?? ingredientById.get(id)).name

/** Ce que l'utilisateur ne veut pas voir dans ses repas. `count` : recettes encore possibles. */
export default function AvoidPicker({ avoid, count, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const toggle = (id) => onChange(avoid.includes(id) ? avoid.filter((x) => x !== id) : [...avoid, id])

  const wanted = plain(search.trim())
  const matches = ({ name }) => plain(name).includes(wanted)
  const chips = (list) => (
    <div className="flex flex-wrap gap-2">
      {list.map(({ id, name }) => (
        <Chip key={id} barred checked={avoid.includes(id)} onChange={() => toggle(id)}>
          {name}
        </Chip>
      ))}
    </div>
  )
  const families = FAMILIES.filter(matches)
  const groups = AISLES.map((aisle) => ({ aisle, list: everything.filter((i) => i.aisle === aisle && matches(i)) })).filter(
    ({ list }) => list.length > 0,
  )

  return (
    <div>
      <ul className="relative flex flex-wrap gap-2 empty:hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {avoid.map((id) => (
            <motion.li key={id} layout initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={snap}>
              <button
                type="button"
                aria-label={`Ne plus éviter : ${avoidName(id)}`}
                onClick={() => toggle(id)}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-alerte-clair pr-3 pl-4 font-medium text-alerte"
              >
                {avoidName(id)}
                <X size={17} strokeWidth={2.6} aria-hidden="true" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <button
        id="choisir-a-eviter"
        type="button"
        onClick={() => setOpen(true)}
        className={`min-h-12 w-full rounded-xl border-2 border-dashed border-doux/40 px-4 font-semibold text-basilic ${avoid.length > 0 ? 'mt-2' : ''}`}
      >
        {avoid.length > 0 ? 'Ajouter un aliment' : "Choisir ce que je n'aime pas"}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} openerId="choisir-a-eviter" label="Aliments que je n'aime pas">
        <h2 className="pr-12 font-display text-2xl font-extrabold">Ce que je n'aime pas</h2>
        <p className="mt-1 text-pretty text-doux">
          Ces aliments ne seront plus proposés. S'ils sont facultatifs dans une recette, ils en sont simplement retirés.
        </p>
        <div className="sticky top-0 z-10 -mx-5 bg-fond px-5 pt-3 pb-3">
          <label className="flex items-center gap-2 rounded-xl border-2 border-trait bg-white px-3 focus-within:border-basilic">
            <Search size={19} className="shrink-0 text-doux" aria-hidden="true" />
            <span className="sr-only">Chercher un aliment</span>
            <input
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Champignons, oignon, feta…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-doux"
            />
          </label>
        </div>
        <div className="flex flex-col gap-5">
          {families.length > 0 && (
            <div role="group" aria-label="Familles d'aliments">
              <p className="mb-2 font-semibold">Toute une famille</p>
              {chips(families)}
            </div>
          )}
          {groups.map(({ aisle, list }) => (
            <div key={aisle} role="group" aria-label={aisle}>
              <p className="mb-2 font-semibold">{aisle}</p>
              {chips(list)}
            </div>
          ))}
          {families.length + groups.length === 0 && <p>Aucun aliment de ce nom dans les recettes.</p>}
          <p className="text-sm text-pretty text-doux">
            En cas d'allergie, vérifie toujours les étiquettes : un produit du commerce peut contenir autre chose.
          </p>
        </div>
        {/* L'ombre pleine cache la liste sous le bouton, jusqu'au bord de l'écran. */}
        <div className="sticky bottom-0 -mx-5 mt-5 bg-fond px-5 pt-3 shadow-[0_3rem_0_var(--color-fond)]">
          <button type="button" onClick={() => setOpen(false)} className="min-h-14 w-full rounded-2xl bg-basilic text-lg font-bold text-white">
            <span className="sr-only">Valider : {plural(count, 'recette')} au choix</span>
            <span aria-hidden="true" className="inline-flex items-center gap-1.5">
              Garder <Rolling text={String(count)} /> recettes
            </span>
          </button>
        </div>
      </Sheet>
    </div>
  )
}
