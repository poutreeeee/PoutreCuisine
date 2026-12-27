import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { Check, ChevronDown, Minus, Plus, X } from 'lucide-react'

const FOCUS_RING =
  'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic'

/** Ressorts communs : `snap` pour ce qui suit le doigt, `glide` pour ce qui se déplace. */
export const snap = { type: 'spring', stiffness: 520, damping: 32 }
export const glide = { type: 'spring', stiffness: 260, damping: 28 }

/** Case à cocher présentée comme une pastille. `barred` : le choix écarte au lieu de retenir. */
export function Chip({ checked, onChange, barred = false, children }) {
  return (
    <motion.label whileTap={{ scale: 0.94 }} transition={snap} className="relative">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={`flex min-h-11 items-center gap-1.5 rounded-full border-2 border-trait bg-white px-4 font-medium transition-colors peer-checked:text-white ${
          barred ? 'peer-checked:border-alerte peer-checked:bg-alerte' : 'peer-checked:border-basilic peer-checked:bg-basilic'
        } ${FOCUS_RING}`}
      >
        <AnimatePresence initial={false}>
          {checked && (
            <motion.span
              aria-hidden="true"
              initial={{ width: 0, scale: 0 }}
              animate={{ width: 18, scale: 1 }}
              exit={{ width: 0, scale: 0 }}
              transition={snap}
              className="-ml-1 flex"
            >
              {barred ? <X size={18} strokeWidth={3} className="shrink-0" /> : <Check size={18} strokeWidth={3} className="shrink-0" />}
            </motion.span>
          )}
        </AnimatePresence>
        {children}
      </span>
    </motion.label>
  )
}

export function Switch({ checked, onChange, children }) {
  return (
    <label className="relative flex min-h-11 items-center justify-between gap-3 font-semibold">
      {children}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? 'justify-end bg-basilic' : 'bg-doux/50'} ${FOCUS_RING}`}
      >
        <motion.span layout transition={snap} className="size-6 rounded-full bg-white" />
      </span>
    </label>
  )
}

/** Choix unique dont la pastille glisse d'une option à l'autre. options : [{ id, name }] */
export function Segmented({ label, options, value, onChange, dark = false, className = '' }) {
  const group = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-1 rounded-2xl p-1 ${dark ? 'bg-white/12' : 'bg-white'} ${className}`}
    >
      {options.map(({ id, name }) => (
        <label key={id} className="relative">
          <input
            type="radio"
            name={group}
            checked={value === id}
            onChange={() => onChange(id)}
            className="peer sr-only"
          />
          {value === id && (
            <motion.span
              layoutId={`${group}-pastille`}
              transition={glide}
              className={`absolute inset-0 ${dark ? 'bg-etiquette' : 'bg-basilic'}`}
              style={{ borderRadius: 12 }}
            />
          )}
          <span
            className={`relative flex min-h-12 items-center justify-center rounded-xl px-2 text-center leading-tight font-semibold transition-colors ${
              value === id ? (dark ? 'text-encre' : 'text-white') : dark ? 'text-white' : 'text-encre'
            } ${FOCUS_RING} ${dark ? 'peer-focus-visible:outline-white' : ''}`}
          >
            {name}
          </span>
        </label>
      ))}
    </div>
  )
}

function StepButton({ label, icon: Icon, atLimit, onClick }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-disabled={atLimit}
      whileTap={atLimit ? undefined : { scale: 0.86 }}
      transition={snap}
      onClick={atLimit ? undefined : onClick}
      className={`flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors ${atLimit ? 'text-doux/40' : 'bg-basilic-clair text-basilic'}`}
    >
      <Icon size={21} strokeWidth={2.5} aria-hidden="true" />
    </motion.button>
  )
}

/** Boutons − / + autour d'une valeur. `less` et `more` décrivent chaque bouton aux lecteurs d'écran. */
export function Stepper({ value, limits, onChange, less, more, children }) {
  const step = limits.step ?? 1
  return (
    <>
      <StepButton label={less} icon={Minus} atLimit={value <= limits.min} onClick={() => onChange(value - step)} />
      <output className="font-display font-bold whitespace-nowrap tabular-nums">{children}</output>
      <StepButton label={more} icon={Plus} atLimit={value >= limits.max} onClick={() => onChange(value + step)} />
    </>
  )
}

/** Hauteur qui s'ouvre et se referme en douceur. */
export function Reveal({ open, children }) {
  // Le contenu ne déborde (contours de focus, ombres) qu'une fois l'ouverture finie.
  const [settled, setSettled] = useState(open)
  return (
    <AnimatePresence initial={false} onExitComplete={() => setSettled(false)}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ ...glide, opacity: { duration: 0.18 } }}
          onAnimationStart={() => setSettled(false)}
          onAnimationComplete={() => setSettled(true)}
          className={settled ? '' : 'overflow-hidden'}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Bloc repliable. */
export function Fold({ title, aside, id, children }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <section className="rounded-2xl bg-white">
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full items-center gap-2 rounded-2xl px-4 py-2 text-left"
      >
        <span className="font-display text-lg font-bold">{title}</span>
        <span className="ml-auto text-right text-sm text-doux">{aside}</span>
        <motion.span aria-hidden="true" animate={{ rotate: open ? 180 : 0 }} transition={glide} className="shrink-0 text-doux">
          <ChevronDown size={20} />
        </motion.span>
      </button>
      <div id={panelId}>
        <Reveal open={open}>
          <div className="px-4 pb-4">{children}</div>
        </Reveal>
      </div>
    </section>
  )
}

const DIGITS = Array.from({ length: 10 }, (_, i) => i)

/** Nombre dont chaque chiffre roule jusqu'à sa nouvelle valeur. Décoratif : prévoir le texte à côté. */
export function Rolling({ text }) {
  const chars = [...text]
  return (
    <span aria-hidden="true" className="inline-flex leading-[1.1] tabular-nums">
      {chars.map((char, i) =>
        /\d/.test(char) ? (
          // Clé comptée depuis la droite : les unités restent les unités quand un chiffre s'ajoute.
          <span key={chars.length - i} className="h-[1.1em] overflow-hidden">
            <motion.span
              initial={false}
              animate={{ y: `${char * -10}%` }}
              transition={{ type: 'spring', stiffness: 170, damping: 24 }}
              className="block"
            >
              {DIGITS.map((n) => (
                <span key={n} className="block h-[1.1em]">
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        ) : (
          <span key={chars.length - i} className="whitespace-pre">
            {char}
          </span>
        ),
      )}
    </span>
  )
}

/** Anneau de progression. Au-delà de 100 %, il est plein. */
export function Ring({ percent, size = 44, width = 5, color = 'var(--color-basilic)', track = 'var(--color-trait)', children }) {
  const r = (size - width) / 2
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={width} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.max(0.001, Math.min(1, percent / 100)) }}
          transition={{ type: 'spring', stiffness: 60, damping: 16 }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}

export function ProgressBar({ label, percent, valueText, color = 'bg-basilic', track = 'bg-trait', className = 'h-2.5' }) {
  const width = Math.min(percent, 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={valueText}
      className={`overflow-hidden rounded-full ${track} ${className}`}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${width}%` }}
        transition={{ type: 'spring', stiffness: 90, damping: 18 }}
        className={`h-full rounded-full transition-colors ${color}`}
      />
    </div>
  )
}

// La sortie est brève : tant qu'elle dure, la page derrière reste inerte.
const leaving = { duration: 0.2, ease: 'easeIn' }
const scrim = { hidden: { opacity: 0 }, shown: { opacity: 1 }, gone: { opacity: 0, transition: leaving } }
const panel = { hidden: { y: '100%' }, shown: { y: 0 }, gone: { y: '100%', transition: leaving } }

function SheetBody({ onClose, openerId, label, children }) {
  const ref = useRef(null)
  const handle = useDragControls()

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => {
      dialog.close()
      document.getElementById(openerId)?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <motion.dialog
      ref={ref}
      aria-label={label}
      initial="hidden"
      animate="shown"
      exit="gone"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Le navigateur peut fermer de force (deux retours d'affilée sur Android).
      onClose={() => !ref.current?.open && onClose()}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-clip bg-transparent text-encre backdrop:bg-transparent"
    >
      <motion.div aria-hidden="true" variants={scrim} transition={{ duration: 0.22 }} onClick={onClose} className="absolute inset-0 bg-encre/60" />
      <motion.div
        variants={panel}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        drag="y"
        dragListener={false}
        dragControls={handle}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.9 }}
        onDragEnd={(_, { offset, velocity }) => (offset.y > 130 || velocity.y > 700) && onClose()}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-2xl flex-col rounded-t-3xl bg-fond after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-fond"
      >
        <div
          onPointerDown={(event) => handle.start(event)}
          className="flex shrink-0 cursor-grab touch-none items-center justify-center rounded-t-3xl pt-2.5 pb-2 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1.5 w-11 rounded-full bg-doux/35" />
        </div>
        <button
          type="button"
          aria-label="Fermer"
          onClick={onClose}
          className="absolute top-2 right-2 z-10 flex size-11 items-center justify-center rounded-full bg-white text-encre shadow-sm"
        >
          <X size={21} aria-hidden="true" />
        </button>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </motion.div>
    </motion.dialog>
  )
}

/** Fenêtre qui monte du bas de l'écran ; se tire vers le bas pour fermer. `openerId` : l'élément qui reprend le focus. */
export function Sheet({ open, onClose, openerId, label, children }) {
  // Hors du formulaire de l'accueil : la touche Entrée ne doit pas lancer la composition.
  return createPortal(
    <AnimatePresence>
      {open && (
        <SheetBody onClose={onClose} openerId={openerId} label={label}>
          {children}
        </SheetBody>
      )}
    </AnimatePresence>,
    document.body,
  )
}
