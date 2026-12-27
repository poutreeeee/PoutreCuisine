import { memo, useCallback, useState } from 'react'
import { Heart } from 'lucide-react'
import { slotOf } from '../data/options.js'
import { useTaste } from '../hooks/useTaste.jsx'
import { ingredientById, recipeOf } from '../utils/catalog.js'
import { formatInteger, listNames } from '../utils/format.js'
import { slotTargets } from '../utils/planner.js'
import { Sheet } from './Controls.jsx'
import MealPicker from './MealPicker.jsx'
import Plate from './Plate.jsx'
import RecipeSheet from './RecipeSheet.jsx'

/** Un plat dans une liste : son assiette, son temps, ses protéines, et ce qu'il manque pour le cuisiner. */
export const Dish = memo(function Dish({ recipeId, kitchen, missing, onOpen }) {
  const { favorites } = useTaste()
  const { name } = recipeOf(recipeId)
  const { macros } = kitchen.plateOf({ recipeId })
  return (
    <li className="border-t border-trait first:border-0 lg:nth-2:border-0">
      <button id={`plat-${recipeId}`} type="button" onClick={() => onOpen(recipeId)} className="touche flex w-full items-center gap-4 py-3 text-left">
        <Plate recipeId={recipeId} layers={kitchen.layersOf(recipeId)} className="w-24 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-tight font-bold text-balance">{name}</span>
          <span className="mt-1 block text-[0.95rem] text-doux tabular-nums">
            {kitchen.methodsOf(recipeId)[0].time} min, {formatInteger(macros.protein)} g de protéines
          </span>
          {missing && (
            <span className="mt-0.5 block text-[0.95rem] text-pretty">
              Il manque : {listNames(missing.map((id) => ingredientById.get(id).name))}
            </span>
          )}
        </span>
        {favorites.includes(recipeId) && <Heart size={20} aria-label="Favori" className="shrink-0 fill-basilic text-basilic" />}
      </button>
    </li>
  )
})

/** `tabIndex` : la liste reprend le focus si le plat que l'on ferme n'y est plus. */
export const DishList = ({ children }) => (
  <ul tabIndex={-1} className="outline-none lg:grid lg:grid-cols-2 lg:gap-x-10">
    {children}
  </ul>
)

/**
 * La fiche d'un plat pris hors du menu (frigo, livre de recettes). `plan` et `onPlace` permettent de le
 * mettre au menu. Renvoie de quoi l'ouvrir, et la fenêtre à poser dans la page.
 */
export function useDishSheet({ kitchen, needs, slots, people, plan = null, onPlace }) {
  // Même forme qu'un repas du plan. `adjusted` : l'assiette a été réglée à la main.
  const [meal, setMeal] = useState(null)
  // Stable : ouvrir un plat ne redessine pas toute la liste.
  const open = useCallback(
    (recipeId) => {
      const { kind } = recipeOf(recipeId)
      // Avec le coach, l'assiette est déjà à la bonne taille pour ce moment de la journée.
      const slot = slots.find((id) => slotOf(id).kind === kind)
      const plate = needs && slot ? kitchen.fit(recipeId, slotTargets(needs, slots)[slot]) : { size: 1, protein: 1 }
      setMeal({ recipeId, portions: people, ...plate })
    },
    [kitchen, needs, slots, people],
  )
  const recipe = meal && recipeOf(meal.recipeId)
  const sheet = (
    <Sheet open={meal !== null} onClose={() => setMeal(null)} openerId={`plat-${meal?.recipeId}`} label={recipe?.name ?? 'Recette'}>
      {meal && (
        <RecipeSheet
          meal={meal}
          kitchen={kitchen}
          note={recipe.isImprovised ? "Un plat simple imaginé avec ce que tu as : goûte et ajuste l'assaisonnement." : null}
          onChange={(changes) => setMeal({ ...meal, ...changes, adjusted: meal.adjusted || 'size' in changes })}
        >
          {plan && (
            <MealPicker
              key={meal.recipeId}
              plan={plan}
              accepts={(other) => slotOf(other.slot).kind === recipe.kind}
              action="Mettre à mon menu"
              title="À la place de quel repas ?"
              primary
              onPick={(index) => {
                const { portions, ...plate } = meal
                setMeal(null)
                // Le repas garde ses convives, sauf si on vient d'en choisir le nombre ici.
                onPlace(index, portions === people ? plate : meal)
              }}
            />
          )}
        </RecipeSheet>
      )}
    </Sheet>
  )
  return { open, sheet }
}
