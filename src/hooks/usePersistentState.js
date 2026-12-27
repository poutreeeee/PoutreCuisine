import { useEffect, useState } from 'react'

const PREFIX = 'poutrecuisine:v1:'

function read(key, fallback, revive) {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key))
    return (value === null ? undefined : revive(value)) ?? fallback
  } catch {
    return fallback
  }
}

/**
 * useState sauvegardé en localStorage. `revive` contrôle ou met à jour la valeur
 * relue ; s'il renvoie undefined, on repart de `fallback`.
 */
export function usePersistentState(key, fallback, revive = (value) => value) {
  const [value, setValue] = useState(() => read(key, fallback, revive))

  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch {
      // Stockage plein ou bloqué (navigation privée) : l'app marche, sans sauvegarde.
    }
  }, [key, value])

  return [value, setValue]
}
