import { createContext, useContext, useMemo } from 'react'
import { usePersistentState } from './usePersistentState.js'
import { reviveRecipes } from '../utils/saved.js'

const TasteContext = createContext(null)

const toggled = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

/** Plats favoris, et plats que l'on ne veut plus se voir proposer. L'un exclut l'autre. */
export function TasteProvider({ children }) {
  const [favorites, setFavorites] = usePersistentState('favorites', [], reviveRecipes)
  const [banned, setBanned] = usePersistentState('banned', [], reviveRecipes)
  const taste = useMemo(
    () => ({
      favorites,
      banned,
      toggleFavorite: (id) => {
        setFavorites((list) => toggled(list, id))
        setBanned((list) => list.filter((x) => x !== id))
      },
      toggleBanned: (id) => {
        setBanned((list) => toggled(list, id))
        setFavorites((list) => list.filter((x) => x !== id))
      },
    }),
    [favorites, banned, setFavorites, setBanned],
  )
  return <TasteContext value={taste}>{children}</TasteContext>
}

export const useTaste = () => useContext(TasteContext)
