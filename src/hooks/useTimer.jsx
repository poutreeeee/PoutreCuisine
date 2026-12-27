import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'

const TimerContext = createContext(null)
export const useTimer = () => useContext(TimerContext)

/** Trois séries de bips, programmées d'avance : elles sonnent même si la page est ralentie entre-temps. */
function scheduleBeeps(seconds) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext
  if (!AudioContext) return () => {}
  const audio = new AudioContext()
  const start = audio.currentTime + seconds
  for (const at of [0, 0.25, 0.5, 1.5, 1.75, 2, 3, 3.25, 3.5]) {
    const note = audio.createOscillator()
    const volume = audio.createGain()
    note.frequency.value = 880
    volume.gain.setValueAtTime(0.0001, start + at)
    volume.gain.exponentialRampToValueAtTime(0.4, start + at + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.2)
    note.connect(volume).connect(audio.destination)
    note.start(start + at)
    note.stop(start + at + 0.22)
  }
  return () => audio.close().catch(() => {})
}

/** Un seul minuteur pour toute l'app : il continue quand on ferme la recette. */
export function TimerProvider({ children }) {
  // { label, endsAt } ; `endsAt` en millisecondes.
  const [timer, setTimer] = useState(null)
  const silence = useRef(() => {})

  const actions = useMemo(
    () => ({
      start: (seconds, label) => {
        silence.current()
        // Le son doit être préparé pendant l'appui, sinon le téléphone le refuse.
        silence.current = scheduleBeeps(seconds)
        setTimer({ label, endsAt: Date.now() + seconds * 1000 })
      },
      stop: () => {
        silence.current()
        silence.current = () => {}
        setTimer(null)
      },
    }),
    [],
  )
  const value = useMemo(() => ({ timer, ...actions }), [timer, actions])
  return <TimerContext value={value}>{children}</TimerContext>
}

/** Secondes restantes, mises à jour chaque seconde. */
export function useCountdown(endsAt) {
  const left = () => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
  const [seconds, setSeconds] = useState(left)
  useEffect(() => {
    setSeconds(left())
    // Déjà fini quand on arrive sur cet écran : il a sonné ailleurs.
    if (left() === 0) return
    const interval = setInterval(() => {
      const next = left()
      setSeconds(next)
      if (next > 0) return
      clearInterval(interval)
      navigator.vibrate?.([300, 150, 300, 150, 500])
    }, 250)
    return () => clearInterval(interval)
  }, [endsAt])
  return seconds
}

/** Garde l'écran allumé tant que le composant est affiché : on cuisine avec les mains prises. */
export function useAwake() {
  useEffect(() => {
    if (!navigator.wakeLock) return
    let lock = null
    let isGone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (isGone) lock.release()
      } catch {
        // Batterie faible ou refus : l'écran s'éteindra comme d'habitude.
      }
    }
    ask()
    // Le verrou saute quand on change d'app : on le reprend au retour.
    document.addEventListener('visibilitychange', ask)
    return () => {
      isGone = true
      document.removeEventListener('visibilitychange', ask)
      lock?.release()
    }
  }, [])
}
