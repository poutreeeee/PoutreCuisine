import { memo, useMemo } from 'react'
import { motion } from 'motion/react'
import { recipeById } from '../utils/catalog.js'
import { seedOf, seeded } from '../utils/random.js'
import { createTools, Layer } from './food.jsx'

const CERAMIC = {
  assiette: { rim: '#ffffff', edge: '#dfe7e2', well: '#f4f7f5' },
  bol: { rim: '#2f7f86', edge: '#256a70', well: '#22595e' },
}

const fall = {
  hidden: { opacity: 0, y: -46, scale: 0.6, rotate: -14 },
  shown: (delay) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    rotate: 0,
    transition: { type: 'spring', stiffness: 260, damping: 17, delay, opacity: { duration: 0.12, delay } },
  }),
}

/**
 * L'assiette d'une recette vue de dessus, dessinée à partir de ses ingrédients.
 * `layers` : ses couches, si un ingrédient en a été retiré.
 * `drop` : les couches tombent l'une après l'autre dans l'assiette, après `delay` secondes.
 */
export default memo(function Plate({ recipeId, layers: plate = recipeById.get(recipeId).plate, drop = false, delay = 0, className = '' }) {
  const isBowl = /^(bol|soupe)/.test(plate[0])
  const { rim, edge, well } = CERAMIC[isBowl ? 'bol' : 'assiette']
  const layers = useMemo(() => {
    const tools = createTools(seeded(seedOf(recipeId)))
    // Les couches se partagent les places libres : elles se dessinent dans l'ordre, une seule fois.
    return plate.map((name) => ({ name, drawing: Layer({ name, tools }) }))
  }, [recipeId, plate])

  return (
    <svg viewBox="-100 -100 200 200" aria-hidden="true" className={`block overflow-visible ${className}`}>
      <ellipse cy={7} rx={95} ry={94} fill="#14231d" opacity={0.14} />
      <circle r={95} fill={edge} />
      <circle r={92} fill={rim} />
      <circle r={77} fill={edge} />
      <circle r={75} fill={well} />
      <g transform={isBowl ? undefined : 'scale(1.14)'}>
        {layers.map(({ name, drawing }, i) =>
          drop ? (
            <motion.g key={name} variants={fall} initial="hidden" animate="shown" custom={delay + i * 0.11}>
              {drawing}
            </motion.g>
          ) : (
            <g key={name}>{drawing}</g>
          ),
        )}
      </g>
      <path d="M-74-46A87 87 0 0 1-30-82" fill="none" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={isBowl ? 0.35 : 0.9} />
    </svg>
  )
})
