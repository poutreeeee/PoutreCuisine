import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotionConfig } from 'motion/react'
import Plate from './Plate.jsx'

const roll = {
  enter: { x: '115%', rotate: 200 },
  rest: { x: 0, rotate: 0, transition: { type: 'spring', stiffness: 70, damping: 15 } },
  leave: { x: '-130%', rotate: -200, transition: { duration: 0.55, ease: [0.6, 0, 0.8, 0.4] } },
}

/** Assiettes qui roulent l'une après l'autre, toutes les `every` millisecondes. */
export default function RollingPlates({ recipeIds, every = 4200, className = '' }) {
  const still = useReducedMotionConfig()
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    if (still) return
    const timer = setInterval(() => !document.hidden && setTurn((t) => t + 1), every)
    return () => clearInterval(timer)
  }, [still, every])

  const recipeId = recipeIds[turn % recipeIds.length]
  return (
    <div aria-hidden="true" className={`relative aspect-square ${className}`}>
      <AnimatePresence initial={false}>
        <motion.div key={turn} variants={roll} initial="enter" animate="rest" exit="leave" className="absolute inset-0">
          <div className="tourne">
            <Plate recipeId={recipeId} drop delay={turn === 0 ? 0.15 : 0.45} className="w-full" />
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
