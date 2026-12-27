import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { Check, Copy, Pencil, Share2, ShoppingCart } from 'lucide-react'
import { storeName } from '../data/options.js'
import { copyText } from '../utils/clipboard.js'
import { estimatedPrice } from '../utils/catalog.js'
import { formatEuros, formatQty, plural } from '../utils/format.js'
import { groupByAisle, shoppingListText, totalCost } from '../utils/shopping.js'
import AddArticle from './AddArticle.jsx'
import { Fold, glide, Reveal, snap, Switch } from './Controls.jsx'
import PriceEditor from './PriceEditor.jsx'

const ACTION = 'min-h-11 font-semibold text-basilic underline underline-offset-4'
const SHARE_BUTTON =
  'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-basilic px-4 font-semibold sm:flex-none sm:px-6'

/** Le chariot avance à chaque article coché. */
function CartTrack({ done, count }) {
  const percent = count === 0 ? 100 : (done / count) * 100
  const full = done === count && count > 0
  return (
    <div className="rounded-2xl bg-white px-4 pt-3 pb-4">
      <p className="mb-7 flex justify-between gap-3 font-semibold">
        <span>{full ? 'Tout est dans le chariot !' : 'Dans le chariot'}</span>
        <span className="tabular-nums text-doux">
          {done} sur {count}
        </span>
      </p>
      <div aria-hidden="true" className="relative mr-7 h-2 rounded-full bg-trait">
        <motion.div
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 17 }}
          className="relative h-full rounded-full bg-basilic"
        >
          <motion.span
            key={done}
            initial={{ rotate: -14, y: -3 }}
            animate={{ rotate: full ? [0, -12, 12, -8, 0] : 0, y: 0 }}
            transition={full ? { duration: 0.7 } : { type: 'spring', stiffness: 300, damping: 9 }}
            className="absolute -top-7 left-full -ml-1.5 text-basilic"
          >
            <ShoppingCart size={29} strokeWidth={2.3} />
          </motion.span>
        </motion.div>
      </div>
    </div>
  )
}

function Row({ line, checked, isCustom, onToggle, onEdit, editing, children }) {
  const { id, name, packs, cost, qty, ingredient } = line
  // Une ligne qui sort de la liste ne doit plus réagir.
  const isPresent = useIsPresent()
  return (
    <motion.li inert={!isPresent} layout="position" initial={false} exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }} transition={glide} className="bg-white">
      <div className="flex items-center gap-2">
        <label className="relative flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2">
          <input type="checkbox" data-article checked={checked} onChange={onToggle} className="peer sr-only" />
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ scale: checked ? [1, 1.28, 1] : 1 }}
            transition={{ duration: 0.3 }}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-doux/50 text-white transition-colors peer-checked:border-basilic peer-checked:bg-basilic peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic"
          >
            <svg viewBox="0 0 20 20" width={20} height={20}>
              <motion.path
                d="M4 10.5L8.3 15L16 5.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
                transition={{ duration: 0.22 }}
              />
            </svg>
          </motion.span>
          <span className={`min-w-0 flex-1 transition-colors ${checked ? 'text-doux' : ''}`}>
            <span className="block font-semibold wrap-anywhere">
              <span data-on={checked} className="barre">
                {name}
              </span>
            </span>
            {ingredient && (
              <span className="block text-sm text-doux">
                <span className={packs > 1 && !checked ? 'font-bold text-encre' : ''}>{packs} ×</span> {ingredient.pack.label},{' '}
                <span className="whitespace-nowrap">besoin de {formatQty(qty, ingredient.unit)}</span>
              </span>
            )}
          </span>
        </label>
        <button
          id={`prix-${id}`}
          type="button"
          aria-expanded={editing}
          aria-label={`${name}, ${cost === null ? 'sans prix' : formatEuros(cost)}${isCustom ? ', prix corrigé' : ''}. Modifier`}
          onClick={onEdit}
          className={`-mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 tabular-nums ${checked ? 'text-doux' : 'font-semibold'}`}
        >
          <span className={isCustom ? 'rounded bg-etiquette px-1 text-encre' : ''}>{cost === null ? 'Prix' : formatEuros(cost)}</span>
          <Pencil size={14} className="text-doux" aria-hidden="true" />
        </button>
      </div>
      <Reveal open={editing}>{children}</Reveal>
    </motion.li>
  )
}

export default function ShoppingList({
  plan,
  kitchen,
  lines,
  stock,
  isChecked,
  onToggle,
  hideChecked,
  setHideChecked,
  onPrice,
  onStock,
  onAddExtra,
  onChangeExtra,
  onRemoveExtra,
}) {
  // Absent de la plupart des navigateurs d'ordinateur : il reste alors « Copier la liste ».
  const canShare = typeof navigator.share === 'function'
  const [copyState, setCopyState] = useState('idle')
  const [editingId, setEditingId] = useState(null)
  const [status, setStatus] = useState('')
  const listRef = useRef(null)

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2500)
    return () => clearTimeout(timer)
  }, [copyState])

  const text = () => shoppingListText(lines, plan)
  const copy = async () => setCopyState((await copyText(text())) ? 'done' : 'failed')
  const share = async () => {
    try {
      await navigator.share({ title: `Liste de courses ${storeName(plan.storeId)}`, text: text() })
    } catch (error) {
      // AbortError : la personne a refermé le menu de partage.
      if (error.name !== 'AbortError') await copy()
    }
  }

  const checkedCount = lines.filter(isChecked).length
  const visible = hideChecked ? lines.filter((line) => !isChecked(line)) : lines

  /** Applique un changement, puis place le focus sur `target` : la ligne d'origine a pu disparaître. */
  const changeThenFocus = (change, target) => {
    flushSync(change)
    const element = typeof target === 'function' ? target() : document.getElementById(target)
    element?.focus({ preventScroll: true })
  }

  const toggle = (line, box) => {
    if (!hideChecked) return onToggle(line)
    // Les lignes qui sortent de la liste sont encore là, inertes, le temps de leur animation.
    const boxes = [...listRef.current.querySelectorAll('[data-article]')].filter((b) => !b.closest('[inert]'))
    const position = boxes.indexOf(box)
    changeThenFocus(
      () => onToggle(line),
      () => boxes[position + 1] ?? boxes[position - 1] ?? document.getElementById('liste-outils'),
    )
  }

  const closeEditor = (id, change = () => {}) =>
    changeThenFocus(() => {
      change()
      setEditingId(null)
    }, `prix-${id}`)

  const editorFor = (line) => {
    const { id, name, ingredient } = line
    if (!ingredient) {
      return (
        <PriceEditor
          label={`Prix estimé : ${name}`}
          cents={line.cost}
          optional
          onSave={(cents) => closeEditor(id, () => onChangeExtra(id, { cents }))}
          onCancel={() => closeEditor(id)}
        >
          <button
            type="button"
            className={ACTION}
            onClick={() =>
              changeThenFocus(() => {
                onRemoveExtra(id)
                setEditingId(null)
                setStatus(`${name} supprimé de la liste.`)
              }, 'liste-outils')
            }
          >
            Supprimer l'article
          </button>
        </PriceEditor>
      )
    }
    return (
      <PriceEditor
        label={`${name}, ${ingredient.pack.label}, chez ${storeName(plan.storeId)}`}
        cents={kitchen.priceOf(id)}
        onSave={(cents) => closeEditor(id, () => onPrice(id, cents))}
        onCancel={() => closeEditor(id)}
      >
        <button
          type="button"
          className={ACTION}
          onClick={() =>
            changeThenFocus(() => {
              onStock(id)
              setEditingId(null)
              setStatus(`${name} déplacé dans Déjà en stock.`)
            }, 'deja-en-stock')
          }
        >
          J'en ai déjà
        </button>
        {kitchen.isCustom(id) && (
          <button type="button" className={ACTION} onClick={() => closeEditor(id, () => onPrice(id, null))}>
            Revenir à {formatEuros(estimatedPrice(id, plan.storeId))}
          </button>
        )}
      </PriceEditor>
    )
  }

  return (
    <>
      <CartTrack done={checkedCount} count={lines.length} />
      <div className="mt-3 flex gap-2">
        {canShare && (
          <button type="button" onClick={share} className={`${SHARE_BUTTON} bg-basilic text-white`}>
            <Share2 size={19} aria-hidden="true" />
            Partager
          </button>
        )}
        <button type="button" onClick={copy} className={`${SHARE_BUTTON} text-basilic`}>
          {copyState === 'done' ? <Check size={19} aria-hidden="true" /> : <Copy size={19} aria-hidden="true" />}
          <span aria-live="polite">
            {
              {
                idle: canShare ? 'Copier' : 'Copier la liste',
                done: canShare ? 'Copiée' : 'Liste copiée',
                failed: 'Copie refusée',
              }[copyState]
            }
          </span>
        </button>
      </div>

      <div id="liste-outils" tabIndex={-1} className="mt-3 flex flex-col gap-3 outline-none">
        <AddArticle onAdd={onAddExtra} />
        <div className="rounded-2xl bg-white px-4 py-1.5">
          <Switch checked={hideChecked} onChange={setHideChecked}>
            <span>
              Masquer les articles cochés{' '}
              <span className="font-medium tabular-nums text-doux">({checkedCount})</span>
            </span>
          </Switch>
        </div>
      </div>
      <p className="mt-3 text-sm text-pretty text-doux">
        Touche un prix pour le corriger, ou pour signaler que tu en as déjà.
      </p>
      <p role="status" className="sr-only">
        {status}
      </p>

      <div ref={listRef} className="mt-5 flex flex-col gap-6">
        {groupByAisle(visible).map((group) => (
          <section key={group.aisle} aria-label={group.aisle}>
            <h2 className="mb-2 flex items-baseline justify-between font-display text-lg font-bold">
              {group.aisle}
              {group.lines.some((line) => line.cost !== null) && (
                <span className="text-sm font-medium tabular-nums text-doux">{formatEuros(totalCost(group.lines))}</span>
              )}
            </h2>
            <ul className="relative divide-y divide-trait overflow-clip rounded-2xl bg-white px-4">
              <AnimatePresence initial={false} mode="popLayout">
              {group.lines.map((line) => (
                <Row
                  key={line.id}
                  line={line}
                  checked={isChecked(line)}
                  isCustom={Boolean(line.ingredient) && kitchen.isCustom(line.id)}
                  onToggle={(event) => toggle(line, event.target)}
                  editing={editingId === line.id}
                  onEdit={() => setEditingId(editingId === line.id ? null : line.id)}
                >
                  {editorFor(line)}
                </Row>
              ))}
              </AnimatePresence>
            </ul>
          </section>
        ))}
        {visible.length === 0 && (
          <motion.p initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={snap} className="rounded-2xl bg-basilic-clair p-4 font-semibold text-basilic">
            {lines.length === 0 ? 'Rien à acheter : tu as déjà tout.' : 'Plus rien à prendre, tu peux passer en caisse.'}
          </motion.p>
        )}

        {stock.length > 0 && (
          <Fold id="deja-en-stock" title="Déjà en stock" aside={plural(stock.length, 'article')}>
            <ul className="divide-y divide-trait">
              {stock.map(({ ingredient, qty }) => (
                <li key={ingredient.id} className="flex min-h-14 items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{ingredient.name}</span>
                    <span className="block text-sm text-doux">besoin de {formatQty(qty, ingredient.unit)}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Racheter ${ingredient.name}`}
                    className={`${ACTION} shrink-0`}
                    onClick={() =>
                      changeThenFocus(() => {
                        onStock(ingredient.id)
                        setStatus(`${ingredient.name} remis dans la liste.`)
                      }, `prix-${ingredient.id}`)
                    }
                  >
                    À racheter
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-pretty text-doux">Non compté dans le budget. Vérifie que tu en as assez.</p>
          </Fold>
        )}
      </div>

      <p className="mt-6 text-sm text-pretty text-doux">
        Prix estimés, à vérifier en rayon. Le sel et le poivre ne sont pas comptés.
      </p>
    </>
  )
}
