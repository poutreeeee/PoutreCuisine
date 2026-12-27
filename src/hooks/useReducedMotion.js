import { useSyncExternalStore } from 'react'

const query = window.matchMedia('(prefers-reduced-motion: reduce)')
const subscribe = (onChange) => {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Vrai si l'appareil demande de limiter les animations. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => query.matches)
