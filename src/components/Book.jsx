import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useTaste } from '../hooks/useTaste.jsx'
import { ingredientById, recipeOf, recipes } from '../utils/catalog.js'
import { todayIso } from '../utils/dates.js'
import { plain, plural } from '../utils/format.js'
import { seedOf, seeded } from '../utils/random.js'
import { Chip, SearchField, Segmented } from './Controls.jsx'
import { Dish, DishList, useDishSheet } from './Dish.jsx'

const KINDS = [
  { id: 'repas', name: 'Repas' },
  { id: 'petit_dejeuner', name: 'Petit-déj' },
  { id: 'collation', name: 'Collation' },
]
const FILTERS = [
  { id: 'rapide', name: 'Rapide' },
  { id: 'vegetarien', name: 'Végétarien' },
  { id: 'proteine', name: 'Riche en protéines' },
]
// De quoi remplir un écran de téléphone d'abord, pour s'ouvrir vite ; la suite arrive en approchant du bas.
const START = 7
const PAGE = 6

// Ce que l'on peut taper pour trouver une recette : son nom ou ses ingrédients.
const words = new Map(recipes.map((r) => [r.id, plain([r.name, ...r.lines.map(({ id }) => ingredientById.get(id).name)].join(' '))]))

/** Un ordre différent chaque jour, pour que tout le livre finisse par passer en tête. */
function shuffled(list, seed) {
  const random = seeded(seedOf(seed))
  return list.map((item) => ({ item, at: random() })).toSorted((a, b) => a.at - b.at).map(({ item }) => item)
}

/** Toutes les recettes qui vont avec ses goûts et ses appareils. */
export default function Book({ kitchen, needs, slots, people, plan, onPlace }) {
  const { favorites, banned } = useTaste()
  const [kind, setKind] = useState('repas')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState([])
  // null, 'favorites' ou 'banned'
  const [only, setOnly] = useState(null)
  const { open, sheet } = useDishSheet({ kitchen, needs, slots, people, plan, onPlace })

  const order = useMemo(() => shuffled(recipes, todayIso()), [])
  const wanted = useDeferredValue(plain(search.trim()))
  const found = useMemo(() => {
    const terms = wanted.split(/\s+/).filter(Boolean)
    const passes = (id) => kitchen.passes(id, filters)
    if (only) {
      const list = only === 'favorites' ? favorites : banned
      return list.toReversed().filter((id) => passes(id) && terms.every((term) => (words.get(id) ?? plain(recipeOf(id).name)).includes(term)))
    }
    return (
      order
        // Une recherche regarde partout, sans tenir compte du moment de la journée.
        .filter((r) => (terms.length > 0 ? terms.every((term) => words.get(r.id).includes(term)) : r.kind === kind))
        .filter((r) => !banned.includes(r.id) && kitchen.isPossible(r.id) && passes(r.id))
        .map((r) => r.id)
        // Le nom passe avant les ingrédients.
        .toSorted((a, b) => (terms.length > 0 ? plain(recipeOf(b).name).includes(wanted) - plain(recipeOf(a).name).includes(wanted) : 0))
    )
  }, [order, wanted, kind, filters, only, favorites, banned, kitchen])

  const [count, setCount] = useState(START)
  const choice = `${wanted} ${kind} ${filters} ${only}`
  const [shownChoice, setShownChoice] = useState(choice)
  if (shownChoice !== choice) {
    setShownChoice(choice)
    setCount(START)
  }
  const endRef = useRef(null)
  const hasMore = count < found.length
  useEffect(() => {
    if (!hasMore) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setCount((n) => n + PAGE), { rootMargin: '700px' })
    observer.observe(endRef.current)
    return () => observer.disconnect()
    // `count` : la suite peut encore tenir à l'écran, il faut regarder à nouveau.
  }, [hasMore, count])

  const toggleFilter = (id) => setFilters((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  const toggleOnly = (id) => setOnly(only === id ? null : id)

  return (
    <div>
      <h1 className="font-display text-3xl leading-tight font-extrabold text-balance">Toutes les recettes</h1>
      <div className="mt-4">
        <SearchField label="Chercher une recette ou un ingrédient" placeholder="Burger, poulet, courgette…" value={search} onChange={setSearch} />
      </div>
      {!only && wanted === '' && <Segmented label="Moment de la journée" options={KINDS} value={kind} onChange={setKind} className="mt-3" />}
      <div className="sans-barre -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 py-1 whitespace-nowrap">
        <Chip checked={only === 'favorites'} onChange={() => toggleOnly('favorites')}>
          Mes favoris
        </Chip>
        {FILTERS.map(({ id, name }) => (
          <Chip key={id} checked={filters.includes(id)} onChange={() => toggleFilter(id)}>
            {name}
          </Chip>
        ))}
        {(banned.length > 0 || only === 'banned') && (
          <Chip checked={only === 'banned'} onChange={() => toggleOnly('banned')}>
            Écartés
          </Chip>
        )}
      </div>

      <p role="status" className="mt-4 mb-1 text-sm text-doux">
        {found.length > 0 && plural(found.length, 'recette')}
      </p>
      <DishList>
        {found.slice(0, count).map((id) => (
          <Dish key={id} recipeId={id} kitchen={kitchen} onOpen={open} />
        ))}
      </DishList>
      {hasMore && <div ref={endRef} className="h-24" />}
      {found.length === 0 && (
        <p className="max-w-prose text-lg text-pretty">
          {only === 'favorites' && favorites.length === 0
            ? "Pas encore de favori. Ouvre une recette et touche le cœur : elle reviendra plus souvent dans tes menus."
            : 'Aucune recette ne correspond. Essaie un autre mot ou retire un filtre.'}
        </p>
      )}
      {sheet}
    </div>
  )
}
