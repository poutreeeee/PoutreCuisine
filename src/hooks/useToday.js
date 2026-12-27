import { useEffect, useState } from 'react'
import { todayIso } from '../utils/dates.js'

/** La date du jour, relue quand on revient sur l'app : elle peut rester ouverte toute la nuit. */
export function useToday() {
  const [today, setToday] = useState(todayIso)
  useEffect(() => {
    const read = () => document.visibilityState === 'visible' && setToday(todayIso())
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [])
  return today
}
