import { useEffect, useLayoutEffect, useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { motion, useReducedMotionConfig } from 'motion/react'
import { formatInteger } from '../utils/format.js'
import { Rolling, snap } from './Controls.jsx'

const GAP = 12

/**
 * Règle graduée qui se fait glisser sous un repère, comme un mètre ruban.
 * Le défilement est celui du téléphone, avec son élan ; clavier et boutons − / + font la même chose.
 */
export default function Ruler({ label, unit, limits, step = 1, major = 10, value, onChange }) {
  const trackRef = useRef(null)
  const drag = useRef(null)
  // Dernière valeur venue du défilement : inutile de redéplacer la règle pour elle.
  const scrolled = useRef(null)
  // Position visée par un déplacement automatique : on ne lit pas la règle en chemin.
  const heading = useRef(null)
  const still = useReducedMotionConfig()
  const count = Math.round((limits.max - limits.min) / step) + 1
  const indexOf = (v) => Math.round((v - limits.min) / step)
  const clamp = (v) => Math.min(limits.max, Math.max(limits.min, v))

  const slideTo = (index) => {
    const left = index * GAP
    if (Math.abs(trackRef.current.scrollLeft - left) < 1) return
    heading.current = left
    trackRef.current.scrollTo({ left, behavior: still ? 'auto' : 'smooth' })
  }

  useLayoutEffect(() => {
    trackRef.current.scrollLeft = indexOf(value) * GAP
    scrolled.current = value
    // Uniquement à l'ouverture : ensuite, voir l'effet suivant.
  }, [])
  useEffect(() => {
    if (scrolled.current !== value) slideTo(indexOf(value))
  }, [value])

  const read = () => {
    if (heading.current !== null) {
      if (Math.abs(trackRef.current.scrollLeft - heading.current) < 1) heading.current = null
      return
    }
    const next = clamp(limits.min + Math.round(trackRef.current.scrollLeft / GAP) * step)
    if (next === value) return
    scrolled.current = next
    onChange(next)
  }
  const nudge = (by) => {
    scrolled.current = null
    onChange(clamp(value + by * step))
  }
  const onKeyDown = (event) => {
    const moves = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: major, PageDown: -major }
    if (!(event.key in moves)) return
    event.preventDefault()
    nudge(moves[event.key])
  }

  const button = (text, by, Icon) => (
    <motion.button
      type="button"
      aria-label={text}
      whileTap={{ scale: 0.86 }}
      transition={snap}
      onClick={() => nudge(by)}
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/12 text-white"
    >
      <Icon size={22} strokeWidth={2.5} aria-hidden="true" />
    </motion.button>
  )

  return (
    <div>
      <p className="mb-1 text-center font-medium text-white/85">{label}</p>
      <div className="flex items-center justify-center gap-5">
        {button(`${label} : diminuer`, -1, Minus)}
        <p aria-hidden="true" className="flex min-w-36 items-baseline justify-center gap-1.5 font-display font-extrabold">
          <span className="text-6xl">
            <Rolling text={formatInteger(value)} />
          </span>
          <span className="text-xl text-white/80">{unit}</span>
        </p>
        {button(`${label} : augmenter`, 1, Plus)}
      </div>
      <div className="relative mt-2">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={limits.min}
          aria-valuemax={limits.max}
          aria-valuenow={value}
          aria-valuetext={`${formatInteger(value)} ${unit}`}
          onKeyDown={onKeyDown}
          onScroll={read}
          // En fin de course, la règle se cale sur la graduation.
          onScrollEnd={() => {
            heading.current = null
            if (!drag.current) slideTo(indexOf(value))
          }}
          onWheel={() => (heading.current = null)}
          onTouchStart={() => (heading.current = null)}
          // Au doigt, le navigateur défile seul ; à la souris, on tire la règle.
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') return
            heading.current = null
            drag.current = { x: e.clientX, left: trackRef.current.scrollLeft }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (drag.current) trackRef.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x)
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          className="sans-barre cursor-grab overflow-x-auto overscroll-x-contain rounded-2xl active:cursor-grabbing"
          style={{ maskImage: 'linear-gradient(to right, transparent, black 22%, black 78%, transparent)' }}
        >
          <div className="flex h-20 items-end" style={{ width: `calc(100% + ${(count - 1) * GAP}px)`, paddingInline: '50%' }}>
            {Array.from({ length: count }, (_, i) => {
              const isMajor = Math.round(limits.min / step + i) % major === 0
              return (
                <span key={i} className="relative shrink-0" style={{ width: i === count - 1 ? 0 : GAP }}>
                  <span
                    className={`absolute bottom-0 left-0 w-0.5 -translate-x-1/2 rounded-full ${isMajor ? 'h-11 bg-white' : 'h-6 bg-white/45'}`}
                  />
                  {isMajor && (
                    <span className="absolute bottom-12 left-0 -translate-x-1/2 text-sm font-medium text-white/85 tabular-nums">
                      {formatInteger(limits.min + i * step)}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-12 w-1.5 -translate-x-1/2 rounded-full bg-etiquette" />
      </div>
    </div>
  )
}
