import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { STAPLES } from '../data/options.js'
import { useTaste } from '../hooks/useTaste.jsx'
import { ingredientById, isVegetarian, recipes } from '../utils/catalog.js'
import { plural } from '../utils/format.js'
import { improvise } from '../utils/improvise.js'
import { Chip } from './Controls.jsx'
import { Dish, DishList, useDishSheet } from './Dish.jsx'
import IngredientPicker from './IngredientPicker.jsx'

const SUGGESTIONS = 12

/**
 * Ce qu'on a déjà, et ce qu'on peut en faire : recettes possibles, plats improvisés, puis ce à quoi il
 * ne manque presque rien. `plan` et `onPlace` permettent de mettre un plat au menu.
 */
export default function Fridge({ pantry, onStock, kitchen, needs, slots, people, vegetarian, plan, onPlace }) {
  const { banned } = useTaste()
  const { open, sheet } = useDishSheet({ kitchen, needs, slots, people, plan, onPlace })
  const [picking, setPicking] = useState(false)
  const [turn, setTurn] = useState(0)
  const [more, setMore] = useState(1)
  // Une pastille décochée reste à sa place jusqu'à la prochaine ouverture.
  const [shown] = useState(() => [...new Set([...pantry, ...STAPLES])].slice(0, Math.max(SUGGESTIONS, pantry.length)))
  const chips = [...new Set([...shown, ...pantry])]

  const { ready, almost } = useMemo(() => {
    const options = recipes
      .filter((r) => kitchen.isPossible(r.id) && (r.vegetarian || !vegetarian) && !banned.includes(r.id))
      .map((r) => ({ id: r.id, missing: kitchen.missingOf(r.id), fresh: kitchen.freshOf(r.id) }))
    return {
      ready: options.filter((o) => o.missing.length === 0).toSorted((a, b) => b.fresh - a.fresh),
      // Un plat dont on n'a rien d'autre n'est pas « presque prêt ».
      almost: options
        .filter((o) => o.missing.length > 0 && o.missing.length <= 2 && kitchen.plateOf({ recipeId: o.id }).lines.length > o.missing.length)
        .toSorted((a, b) => a.missing.length - b.missing.length || b.fresh - a.fresh),
    }
  }, [kitchen, vegetarian, banned])
  const { ideas, hasOthers } = useMemo(() => {
    const usable = pantry.filter((id) => !kitchen.isAvoided(id) && (isVegetarian(id) || !vegetarian))
    const ideasAt = (n) => improvise(usable, { turn: n, perModel: 2 }).filter((id) => kitchen.isPossible(id)).slice(0, 6)
    const ideas = ideasAt(turn)
    return { ideas, hasOthers: ideasAt(turn + 1).some((id) => !ideas.includes(id)) }
  }, [pantry, kitchen, vegetarian, turn])

  const list = (ids) => (
    <DishList>
      {ids.map((id) => (
        <Dish key={id} recipeId={id} kitchen={kitchen} onOpen={open} />
      ))}
    </DishList>
  )

  return (
    <div>
      <h1 className="font-display text-3xl leading-tight font-extrabold text-balance">Qu'est-ce que tu as chez toi ?</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {chips.map((id) => (
          <Chip key={id} checked={pantry.includes(id)} onChange={() => onStock(id)}>
            {ingredientById.get(id).name}
          </Chip>
        ))}
        <button
          id="ajouter-au-frigo"
          type="button"
          onClick={() => setPicking(true)}
          className="touche flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-basilic"
        >
          <Plus size={18} strokeWidth={2.8} aria-hidden="true" />
          Autre chose
        </button>
      </div>
      <p className="mt-3 text-sm text-pretty text-doux">Ce que tu coches n'est ni acheté ni compté dans le budget, et passe en premier dans tes menus.</p>

      {ready.length > 0 && (
        <section className="mt-9">
          <h2 className="font-display text-2xl font-extrabold">Tu as tout pour ça</h2>
          {list(ready.slice(0, 4 * more).map((o) => o.id))}
        </section>
      )}

      {ideas.length > 0 && (
        <section className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold">Inventé avec ton frigo</h2>
            {hasOthers && (
              <button type="button" onClick={() => setTurn(turn + 1)} className="min-h-11 shrink-0 font-semibold text-basilic">
                D'autres idées
              </button>
            )}
          </div>
          <div key={turn} className="animate-apparait">
            {list(ideas)}
          </div>
        </section>
      )}

      {almost.length > 0 && (
        <section className="mt-9">
          <h2 className="font-display text-2xl font-extrabold">Il ne manque presque rien</h2>
          <DishList>
            {almost.slice(0, 5 * more).map(({ id, missing }) => (
              <Dish key={id} recipeId={id} kitchen={kitchen} missing={missing} onOpen={open} />
            ))}
          </DishList>
        </section>
      )}

      {(ready.length > 4 * more || almost.length > 5 * more) && (
        <button type="button" onClick={() => setMore(more + 1)} className="touche mt-4 min-h-12 w-full rounded-2xl bg-creux font-semibold">
          Voir plus de plats
        </button>
      )}
      {ready.length + ideas.length + almost.length === 0 && (
        <p className="mt-9 max-w-prose text-lg text-pretty">
          {pantry.length === 0
            ? 'Coche quelques ingrédients : je te dis ce que tu peux cuisiner avec.'
            : 'Pas encore de quoi faire un plat. Ajoute un féculent, un légume ou de quoi faire des protéines.'}
        </p>
      )}

      <IngredientPicker
        open={picking}
        onClose={() => setPicking(false)}
        openerId="ajouter-au-frigo"
        title="Dans mes placards"
        intro="Coche ce que tu as en quantité suffisante."
        placeholder="Courgette, riz, œufs…"
        chosen={pantry}
        onToggle={onStock}
        done={pantry.length > 0 ? `Voir les plats avec ${plural(pantry.length, 'ingrédient')}` : 'Fermer'}
      />
      {sheet}
    </div>
  )
}
