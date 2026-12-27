import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Minus, Plus, Search, X } from 'lucide-react'

export const FOCUS_RING =
  'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic'

export const isCalm = () => document.documentElement.hasAttribute('data-calme')

/** Case à cocher présentée comme une pastille. `barred` : le choix écarte au lieu de retenir. */
export function Chip({ checked, onChange, barred = false, children }) {
  const Icon = barred ? X : Check
  return (
    <label className="touche relative">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={`flex min-h-11 items-center gap-1.5 rounded-full bg-creux px-4 font-medium transition-colors peer-checked:inset-ring-2 ${
          barred
            ? 'peer-checked:bg-alerte-clair peer-checked:text-alerte peer-checked:inset-ring-alerte'
            : 'peer-checked:bg-basilic-clair peer-checked:text-basilic peer-checked:inset-ring-basilic'
        } ${FOCUS_RING}`}
      >
        {checked && <Icon size={17} strokeWidth={3} aria-hidden="true" className="-ml-1 shrink-0" />}
        {children}
      </span>
    </label>
  )
}

/** Champ de recherche. La touche Entrée range le clavier au lieu d'envoyer le formulaire. */
export function SearchField({ label, placeholder, value, onChange }) {
  return (
    <label className="flex items-center gap-2.5 rounded-2xl bg-creux px-4 focus-within:outline-3 focus-within:outline-basilic">
      <Search size={19} className="shrink-0 text-doux" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        className="min-h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-doux"
      />
    </label>
  )
}

export function Switch({ checked, onChange, children }) {
  return (
    <label className="relative flex min-h-12 items-center justify-between gap-3 font-medium">
      {children}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? 'bg-basilic' : 'bg-doux/40'} ${FOCUS_RING}`}
      >
        <span className={`size-6 rounded-full bg-white transition-transform duration-200 ease-pose ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </label>
  )
}

/** Choix unique sur une ligne, dont la pastille glisse d'une option à l'autre. options : [{ id, name }] */
export function Segmented({ label, options, value, onChange, dark = false, className = '' }) {
  const group = useId()
  const index = options.findIndex(({ id }) => id === value)
  return (
    <div role="radiogroup" aria-label={label} className={`rounded-2xl p-1 ${dark ? 'bg-white/12' : 'bg-creux'} ${className}`}>
      <div className="relative grid auto-cols-fr grid-flow-col">
        {index >= 0 && (
          <span
            aria-hidden="true"
            className={`absolute inset-y-0 left-0 rounded-xl transition-transform duration-300 ease-pose ${dark ? 'bg-etiquette' : 'bg-basilic'}`}
            style={{ width: `${100 / options.length}%`, transform: `translateX(${index * 100}%)` }}
          />
        )}
        {options.map(({ id, name }) => (
          <label key={id} className="relative">
            <input type="radio" name={group} checked={value === id} onChange={() => onChange(id)} className="peer sr-only" />
            <span
              className={`flex min-h-12 items-center justify-center rounded-xl px-1 text-center leading-tight font-semibold transition-colors max-[374px]:text-sm ${
                value === id ? (dark ? 'text-encre' : 'text-white') : dark ? 'text-white' : 'text-encre'
              } ${FOCUS_RING} ${dark ? 'peer-focus-visible:outline-white' : ''}`}
            >
              {name}
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}

export function StepButton({ label, icon: Icon, atLimit, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={atLimit}
      onClick={atLimit ? undefined : onClick}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${atLimit ? 'text-doux/40' : 'touche bg-basilic-clair text-basilic'}`}
    >
      <Icon size={20} strokeWidth={2.6} aria-hidden="true" />
    </button>
  )
}

/** Boutons − / + autour d'une valeur. `less` et `more` décrivent chaque bouton aux lecteurs d'écran. */
export function Stepper({ value, limits, onChange, less, more, children }) {
  const step = limits.step ?? 1
  return (
    <div className="flex items-center gap-1.5">
      <StepButton label={less} icon={Minus} atLimit={value <= limits.min} onClick={() => onChange(value - step)} />
      <output className="min-w-24 text-center font-semibold whitespace-nowrap tabular-nums">{children}</output>
      <StepButton label={more} icon={Plus} atLimit={value >= limits.max} onClick={() => onChange(value + step)} />
    </div>
  )
}

/** Suit `on` une image plus tard : le navigateur a peint le départ, la transition peut se voir. */
export function useDelayed(on) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!on) return setShown(false)
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setShown(true))
    })
    return () => cancelAnimationFrame(frame)
  }, [on])
  return shown
}

/** Contenu qui s'ouvre et se referme en douceur. Il n'est créé qu'à la première ouverture. */
export function Reveal({ open, id, children }) {
  const [wasOpen, setWasOpen] = useState(open)
  if (open && !wasOpen) setWasOpen(true)
  const shown = useDelayed(open)
  return (
    <div id={id} data-open={open && shown} className="tiroir">
      {/* La marge négative laisse la place aux contours de focus. */}
      <div className="-mx-2 px-2">{wasOpen && children}</div>
    </div>
  )
}

/** Ligne de réglage : son nom, sa valeur, et le détail qui s'ouvre dessous. */
export function Row({ title, value, open, onToggle, id, children }) {
  const panelId = useId()
  return (
    <section className="border-t border-trait">
      <button id={id} type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle} className="flex min-h-15 w-full items-center gap-3 py-2 text-left">
        <span className="shrink-0 font-medium">{title}</span>
        <span className="ml-auto min-w-0 truncate text-right text-doux">{value}</span>
        <ChevronDown size={19} aria-hidden="true" className={`shrink-0 text-doux transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Reveal id={panelId} open={open}>
        <div className="pt-1 pb-6">{children}</div>
      </Reveal>
    </section>
  )
}

/** Ligne qui s'ouvre toute seule. */
export function Fold(props) {
  const [open, setOpen] = useState(false)
  return <Row {...props} open={open} onToggle={() => setOpen(!open)} />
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
            <span className="block transition-transform duration-500 ease-pose" style={{ transform: `translateY(${char * -10}%)` }}>
              {DIGITS.map((n) => (
                <span key={n} className="block h-[1.1em]">
                  {n}
                </span>
              ))}
            </span>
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
export function Ring({ percent, size, width, color, track, children }) {
  const r = (size - width) / 2
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: width }
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle {...circle} stroke={track} />
        <circle
          {...circle}
          stroke={color}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - Math.min(1, percent / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-pose"
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}

export function ProgressBar({ label, percent, valueText, color = 'bg-basilic', track = 'bg-trait', className = 'h-1.5' }) {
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
      <div className={`h-full rounded-full transition-transform duration-500 ease-pose ${color}`} style={{ transform: `translateX(${width - 100}%)` }} />
    </div>
  )
}

const LEAVE_MS = 180
const BLOCK = '[tabindex="-1"]'

function SheetBody({ leaving, onClose, openerId, label, children }) {
  const ref = useRef(null)
  // Il peut changer en route : un plat déplacé rend le focus à sa nouvelle place.
  const opener = useRef(openerId)
  opener.current = openerId
  // Si cet élément n'existe plus : les blocs où l'on était, du plus proche au plus large.
  const around = useRef([])
  const panelRef = useRef(null)
  // Geste en cours sur la poignée : { y, time, moved }.
  const drag = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    for (let block = document.activeElement?.closest(BLOCK); block; block = block.parentElement.closest(BLOCK)) around.current.push(block)
    dialog.showModal()
    return () => {
      dialog.close()
      const target = document.getElementById(opener.current) ?? around.current.find((block) => block.isConnected)
      target?.focus({ preventScroll: true })
    }
  }, [])

  const release = (event) => {
    if (!drag.current) return
    const { moved, time } = drag.current
    drag.current = null
    const speed = moved / Math.max(1, event.timeStamp - time)
    if (event.type === 'pointerup' && (moved > 130 || (moved > 30 && speed > 0.6))) return onClose()
    panelRef.current.style.transition = 'transform 260ms var(--ease-pose)'
    panelRef.current.style.transform = ''
  }

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Le navigateur peut fermer de force (deux retours d'affilée sur Android).
      onClose={() => !ref.current?.open && onClose()}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-clip bg-transparent text-encre backdrop:bg-transparent"
    >
      <div aria-hidden="true" onClick={onClose} className={`absolute inset-0 bg-encre/55 ${leaving ? 'animate-devoile' : 'animate-voile'}`} />
      <div
        ref={panelRef}
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[94dvh] max-w-2xl flex-col rounded-t-3xl bg-fond ${leaving ? 'animate-descend' : 'animate-monte'}`}
      >
        <div
          onPointerDown={(event) => {
            drag.current = { y: event.clientY, time: event.timeStamp, moved: 0 }
            panelRef.current.style.transition = 'none'
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (!drag.current) return
            drag.current.moved = Math.max(0, event.clientY - drag.current.y)
            panelRef.current.style.transform = `translateY(${drag.current.moved}px)`
          }}
          onPointerUp={release}
          onPointerCancel={release}
          className="absolute inset-x-0 top-0 z-10 flex h-9 cursor-grab touch-none justify-center rounded-t-3xl bg-linear-to-b from-fond from-55% to-transparent pt-2.5 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1.5 w-11 rounded-full bg-doux/35" />
        </div>
        <button
          type="button"
          aria-label="Fermer"
          onClick={onClose}
          className="touche absolute top-3 right-3 z-20 flex size-11 items-center justify-center rounded-full bg-creux text-encre"
        >
          <X size={21} aria-hidden="true" />
        </button>
        <div className="min-h-0 overflow-x-clip overflow-y-auto overscroll-contain rounded-t-3xl px-5 pt-9 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </dialog>
  )
}

/** Fenêtre qui monte du bas de l'écran ; se tire vers le bas pour fermer. `openerId` : l'élément qui reprend le focus. */
export function Sheet({ open, children, ...props }) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  // Le contenu reste affiché pendant que la fenêtre descend.
  const last = useRef(null)
  if (open) last.current = { children, ...props }
  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => setMounted(false), isCalm() ? 0 : LEAVE_MS)
    return () => clearTimeout(timer)
  }, [open])
  if (!mounted) return null
  // Hors du formulaire de l'accueil : la touche Entrée ne doit pas lancer la composition.
  return createPortal(<SheetBody {...last.current} {...(open && props)} leaving={!open} />, document.body)
}
