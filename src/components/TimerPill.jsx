import { X } from 'lucide-react'
import { useCountdown, useTimer } from '../hooks/useTimer.jsx'

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

function Running({ timer, onStop }) {
  const seconds = useCountdown(timer.endsAt)
  const isOver = seconds === 0
  return (
    <div className={`pointer-events-auto flex min-h-13 animate-apparait items-center gap-3 rounded-full py-1 pr-1.5 pl-5 ${isOver ? 'bg-etiquette text-encre' : 'bg-encre text-white'}`}>
      <span role="timer" className="font-display text-xl font-bold tabular-nums">
        {isOver ? "C'est prêt" : clock(seconds)}
      </span>
      <span className="max-w-40 truncate text-sm">{timer.label}</span>
      <span role="status" className="sr-only">
        {isOver ? `Minuteur terminé : ${timer.label}` : ''}
      </span>
      <button
        type="button"
        aria-label="Arrêter le minuteur"
        onClick={onStop}
        className={`touche flex size-11 items-center justify-center rounded-full ${isOver ? '' : 'text-white'}`}
      >
        <X size={20} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Le minuteur en cours, posé en bas de l'écran. */
export default function TimerPill({ className = '' }) {
  const { timer, stop } = useTimer()
  if (!timer) return null
  return (
    <div className={`pointer-events-none flex justify-center ${className}`}>
      <Running key={timer.endsAt} timer={timer} onStop={stop} />
    </div>
  )
}
