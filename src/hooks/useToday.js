import { useEffect, useState } from 'react'
import { todayIso } from '../utils/dates.js'

// La demi-heure en cours : « 2026-12-27 25 ». L'écran se met à jour quand elle change, pas à chaque minute.
const read = () => {
  const now = new Date()
  return `${todayIso()} ${now.getHours() * 2 + Math.floor(now.getMinutes() / 30)}`
}

/** La date du jour. L'app peut rester ouverte toute la nuit : le prochain repas suit l'heure, et le menu le jour. */
export function useToday() {
  const [now, setNow] = useState(read)
  useEffect(() => {
    const update = () => document.visibilityState === 'visible' && setNow(read())
    document.addEventListener('visibilitychange', update)
    const timer = setInterval(update, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', update)
      clearInterval(timer)
    }
  }, [])
  return now.split(' ')[0]
}
