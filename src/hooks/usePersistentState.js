import { useEffect, useState } from 'react'

const PREFIX = 'poutrecuisine:v1:'

function read(key, fallback, isValid) {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key))
    return value !== null && isValid(value) ? value : fallback
  } catch {
    return fallback
  }
}

/** useState sauvegardé en localStorage. Une valeur illisible ou périmée est remplacée par `fallback`. */
export function usePersistentState(key, fallback, isValid = () => true) {
  const [value, setValue] = useState(() => read(key, fallback, isValid))

  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch {
      // Stockage plein ou bloqué (navigation privée) : l'app marche, sans sauvegarde.
    }
  }, [key, value])

  return [value, setValue]
}
