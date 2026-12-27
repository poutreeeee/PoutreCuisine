import { motion, useReducedMotionConfig } from 'motion/react'
import { Apple, Croissant, Moon, Sun } from 'lucide-react'

/** Icône et couleur de chaque moment de la journée. */
export const SLOT_LOOK = {
  petit_dejeuner: { icon: Croissant, dot: 'bg-mais', text: 'text-[#8a6400]', soft: 'bg-mais/20' },
  dejeuner: { icon: Sun, dot: 'bg-basilic', text: 'text-basilic', soft: 'bg-basilic-clair' },
  collation: { icon: Apple, dot: 'bg-tomate', text: 'text-[#a93319]', soft: 'bg-tomate/15' },
  diner: { icon: Moon, dot: 'bg-prune', text: 'text-prune', soft: 'bg-prune/15' },
}

const loop = (duration, extra) => ({ duration, repeat: Infinity, ease: 'easeInOut', ...extra })
const once = { duration: 0.2 }
const box = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
const HOT = '#ff8a3c'

// `on` : l'appareil est choisi ; `moving` : il l'est et les animations sont permises.
function Plaques({ on, moving }) {
  return (
    <>
      <path {...box} d="M8 21h26v3a9 9 0 0 1-9 9H17a9 9 0 0 1-9-9zM34 23h8" />
      {[14, 21, 28].map((x, i) => (
        <motion.path
          key={x}
          d={`M${x} 15c-3-3 2-4 0-8`}
          {...box}
          stroke={on ? HOT : 'transparent'}
          animate={moving ? { y: [1, -2, 1], opacity: [0.4, 1, 0.4] } : { y: 0, opacity: on ? 1 : 0 }}
          transition={moving ? loop(1.5, { delay: i * 0.25 }) : once}
        />
      ))}
      <path d="M12 41h18" {...box} stroke={on ? HOT : 'currentColor'} />
    </>
  )
}

function Four({ on, moving }) {
  return (
    <>
      <rect {...box} x={7} y={7} width={34} height={34} rx={5} />
      <path {...box} d="M7 16h34M14 11.5h.1M20 11.5h.1M34 11.5h.1" />
      <motion.rect
        x={13}
        y={22}
        width={22}
        height={13}
        rx={2.5}
        stroke="currentColor"
        strokeWidth={2.6}
        initial={false}
        animate={{ fill: moving ? ['#ffb066', HOT, '#ffb066'] : on ? '#ffb066' : 'rgba(0,0,0,0)' }}
        transition={moving ? loop(2.2) : once}
      />
    </>
  )
}

function Airfryer({ on, moving }) {
  return (
    <>
      <path {...box} d="M10 41V20C10 11 16 6 24 6s14 5 14 14v21zM10 25h28M20 34h8" />
      <motion.g
        style={{ transformOrigin: '24px 16px', transformBox: 'view-box' }}
        animate={{ rotate: moving ? 360 : 0 }}
        transition={moving ? loop(1.6, { ease: 'linear' }) : once}
      >
        <path {...box} stroke={on ? HOT : 'currentColor'} d="M24 16c0-4 4-4 4-1M24 16c0 4-4 4-4 1M24 16c-4 0-4-4-1-4M24 16c4 0 4 4 1 4" strokeWidth={2} />
      </motion.g>
    </>
  )
}

function MicroOndes({ on, moving }) {
  return (
    <>
      <rect {...box} x={5} y={11} width={38} height={26} rx={4} />
      <path {...box} d="M34 11v26M38.5 18h.1M38.5 24h.1M38.5 30h.1" />
      {[19, 24, 29].map((y, i) => (
        <motion.path
          key={y}
          d={`M11 ${y}q3-3 6 0t6 0t6 0`}
          {...box}
          stroke={on ? HOT : 'currentColor'}
          strokeWidth={2}
          animate={{ x: moving ? [-1.5, 1.5, -1.5] : 0, opacity: on ? 1 : 0.25 }}
          transition={moving ? loop(0.9, { delay: i * 0.12 }) : once}
        />
      ))}
    </>
  )
}

const APPLIANCES = { plaques: Plaques, four: Four, airfryer: Airfryer, micro_ondes: MicroOndes }

/** Appareil de cuisine dessiné ; il se met en marche quand il est choisi. */
export function ApplianceIcon({ id, on, size = 44 }) {
  const Drawing = APPLIANCES[id]
  const still = useReducedMotionConfig()
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="overflow-visible">
      <Drawing on={on} moving={on && !still} />
    </svg>
  )
}
