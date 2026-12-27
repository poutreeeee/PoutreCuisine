import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Plate from './Plate.jsx'

const DISHES = ['pizza_tortilla', 'salade_nicoise', 'poulet_paprika_riz', 'curry_pois_chiches', 'bowl_boulgour_poulet', 'gnocchi_courgette_mozza']
const MESSAGES = {
  budget: ['Je choisis tes plats', 'Je partage les paquets', 'Je vérifie le budget'],
  coach: ['Je choisis tes plats', 'Je règle tes assiettes', 'Je vérifie le budget'],
}

/** Plein écran pendant la composition du menu. Se referme en rond sur le plan. */
export default function Composing({ mode }) {
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setBeat((b) => b + 1), 560)
    return () => clearInterval(timer)
  }, [])
  const message = MESSAGES[mode][Math.min(beat, 2)]

  return (
    <motion.div
      role="status"
      initial={{ clipPath: 'circle(0% at 50% 96%)' }}
      animate={{ clipPath: 'circle(150% at 50% 96%)' }}
      exit={{ clipPath: 'circle(0% at 50% 40%)' }}
      transition={{ duration: 0.5, ease: [0.6, 0, 0.2, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 bg-foret px-6 text-white"
    >
      <div className="relative size-64">
        <AnimatePresence initial={false}>
          <motion.div
            key={beat}
            initial={{ scale: 0.5, opacity: 0, rotate: 90 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 1.5, opacity: 0, rotate: -40 }}
            transition={{ type: 'spring', stiffness: 240, damping: 22 }}
            className="absolute inset-0"
          >
            <Plate recipeId={DISHES[beat % DISHES.length]} drop className="w-full" />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative h-9 w-full text-center font-display text-2xl font-bold">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.p key={message} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -26, opacity: 0 }} transition={{ duration: 0.25 }}>
            {message}
          </motion.p>
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
