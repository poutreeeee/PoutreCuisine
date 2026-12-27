import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { STAPLES, slotOf } from '../data/options.js'
import { ingredientById, isVegetarian, recipeOf, recipes } from '../utils/catalog.js'
import { formatInteger, listNames, plural } from '../utils/format.js'
import { improvise } from '../utils/improvise.js'
import { slotTargets } from '../utils/planner.js'
import { Chip, Sheet } from './Controls.jsx'
import IngredientPicker from './IngredientPicker.jsx'
import Plate from './Plate.jsx'
import RecipeSheet from './RecipeSheet.jsx'

const SUGGESTIONS = 12

function Dish({ recipeId, kitchen, missing = [], onOpen }) {
  const { name } = recipeOf(recipeId)
  const { macros } = kitchen.plateOf({ recipeId })
  return (
    <li className="border-t border-trait first:border-0 lg:nth-2:border-0">
      <button id={`plat-${recipeId}`} type="button" onClick={onOpen} className="touche flex w-full items-center gap-4 py-3 text-left">
        <Plate recipeId={recipeId} layers={kitchen.layersOf(recipeId)} className="w-24 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-tight font-bold text-balance">{name}</span>
          <span className="mt-1 block text-[0.95rem] text-doux tabular-nums">
            {kitchen.methodsOf(recipeId)[0].time} min, {formatInteger(macros.protein)} g de protéines
          </span>
          {missing.length > 0 && (
            <span className="mt-0.5 block text-[0.95rem] text-pretty">
              Il manque : {listNames(missing.map((id) => ingredientById.get(id).name))}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}

/** Où ranger ce plat dans le menu : à la place de quel repas. */
function PlaceIn({ plan, recipeId, onPick }) {
  const [open, setOpen] = useState(false)
  const listRef = useRef(null)
  useEffect(() => {
    if (open) listRef.current.focus()
  }, [open])
  const { kind } = recipeOf(recipeId)
  const places = plan.meals.map((meal, index) => ({ meal, index })).filter(({ meal }) => slotOf(meal.slot).kind === kind)
  if (places.length === 0) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="touche mt-9 min-h-14 w-full rounded-2xl bg-basilic text-lg font-semibold text-white">
        Mettre à mon menu
      </button>
    )
  }
  return (
    <div className="mt-9 animate-apparait">
      <h3 ref={listRef} tabIndex={-1} className="mb-1 font-display text-xl font-bold outline-none">À la place de quel repas ?</h3>
      <ul>
        {places.map(({ meal, index }) => (
          <li key={index} className="border-t border-trait first:border-0">
            <button type="button" onClick={() => onPick(index)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left">
              <span className="font-medium">{recipeOf(meal.recipeId).name}</span>
              <span className="shrink-0 text-right text-sm text-doux">
                Jour {meal.day + 1}
                <br />
                {slotOf(meal.slot).name}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Ce qu'on a déjà, et ce qu'on peut en faire : recettes possibles, plats improvisés, puis ce à quoi il
 * ne manque presque rien. `plan` et `onPlace` permettent de mettre un plat au menu.
 */
export default function Fridge({ pantry, onStock, kitchen, needs, slots, people, vegetarian, plan = null, onPlace }) {
  const [picking, setPicking] = useState(false)
  const [turn, setTurn] = useState(0)
  const [more, setMore] = useState(1)
  // Plat ouvert en grand : même forme qu'un repas du plan. `adjusted` : l'assiette a été réglée à la main.
  const [meal, setMeal] = useState(null)
  // Une pastille décochée reste à sa place jusqu'à la prochaine ouverture.
  const [shown] = useState(() => [...new Set([...pantry, ...STAPLES])].slice(0, Math.max(SUGGESTIONS, pantry.length)))
  const chips = [...new Set([...shown, ...pantry])]

  const { ready, almost } = useMemo(() => {
    const options = recipes
      .filter((r) => kitchen.isPossible(r.id) && (r.vegetarian || !vegetarian))
      .map((r) => ({ id: r.id, missing: kitchen.missingOf(r.id), fresh: kitchen.freshOf(r.id) }))
    return {
      ready: options.filter((o) => o.missing.length === 0).toSorted((a, b) => b.fresh - a.fresh),
      // Un plat dont on n'a rien d'autre n'est pas « presque prêt ».
      almost: options
        .filter((o) => o.missing.length > 0 && o.missing.length <= 2 && kitchen.plateOf({ recipeId: o.id }).lines.length > o.missing.length)
        .toSorted((a, b) => a.missing.length - b.missing.length || b.fresh - a.fresh),
    }
  }, [kitchen, vegetarian])
  const { ideas, hasOthers } = useMemo(() => {
    const usable = pantry.filter((id) => !kitchen.isAvoided(id) && (isVegetarian(id) || !vegetarian))
    const ideasAt = (n) => improvise(usable, { turn: n, perModel: 2 }).filter((id) => kitchen.isPossible(id)).slice(0, 6)
    const ideas = ideasAt(turn)
    return { ideas, hasOthers: ideasAt(turn + 1).some((id) => !ideas.includes(id)) }
  }, [pantry, kitchen, vegetarian, turn])

  const open = (recipeId) => {
    const { kind } = recipeOf(recipeId)
    // Avec le coach, l'assiette est déjà à la bonne taille pour ce moment de la journée.
    const slot = slots.find((id) => slotOf(id).kind === kind)
    const plate = needs && slot ? kitchen.fit(recipeId, slotTargets(needs, slots)[slot]) : { size: 1, protein: 1 }
    setMeal({ recipeId, portions: people, ...plate })
  }
  const list = (ids) => (
    <ul className="lg:grid lg:grid-cols-2 lg:gap-x-10">
      {ids.map((id) => (
        <Dish key={id} recipeId={id} kitchen={kitchen} onOpen={() => open(id)} />
      ))}
    </ul>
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
          <ul className="lg:grid lg:grid-cols-2 lg:gap-x-10">
            {almost.slice(0, 5 * more).map(({ id, missing }) => (
              <Dish key={id} recipeId={id} kitchen={kitchen} missing={missing} onOpen={() => open(id)} />
            ))}
          </ul>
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
      <Sheet open={meal !== null} onClose={() => setMeal(null)} openerId={`plat-${meal?.recipeId}`} label={meal ? recipeOf(meal.recipeId).name : 'Recette'}>
        {meal && (
          <RecipeSheet
            meal={meal}
            kitchen={kitchen}
            note={recipeOf(meal.recipeId).isImprovised ? "Un plat simple imaginé avec ce que tu as : goûte et ajuste l'assaisonnement." : null}
            onChange={(changes) => setMeal({ ...meal, ...changes, adjusted: meal.adjusted || 'size' in changes })}
          >
            {plan && (
              <PlaceIn
                plan={plan}
                recipeId={meal.recipeId}
                onPick={(index) => {
                  setMeal(null)
                  onPlace(index, meal)
                }}
              />
            )}
          </RecipeSheet>
        )}
      </Sheet>
    </div>
  )
}
