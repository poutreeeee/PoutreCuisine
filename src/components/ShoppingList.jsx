import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Check, Copy, Share2 } from 'lucide-react'
import { storeName } from '../data/options.js'
import { estimatedPrice } from '../utils/catalog.js'
import { copyText } from '../utils/clipboard.js'
import { formatEuros, formatQty, plural } from '../utils/format.js'
import { groupByAisle, shoppingListText, totalCost } from '../utils/shopping.js'
import AddArticle from './AddArticle.jsx'
import { Fold, FOCUS_RING, ProgressBar, Switch } from './Controls.jsx'
import PriceEditor from './PriceEditor.jsx'

const ACTION = 'min-h-11 font-semibold text-basilic'
const ROUND = 'touche flex min-h-11 items-center gap-2 rounded-full bg-creux px-4 font-semibold'

function Row({ line, checked, isCustom, onToggle, onEdit, editing, children }) {
  const { id, name, packs, cost, qty, ingredient } = line
  return (
    <li className="border-t border-trait first:border-0">
      <div className="flex items-center gap-2">
        <label className="relative flex min-h-15 min-w-0 flex-1 items-center gap-3.5 py-2">
          <input type="checkbox" data-article checked={checked} onChange={onToggle} className="peer sr-only" />
          <span
            aria-hidden="true"
            className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-doux/40 text-transparent transition-colors peer-checked:border-basilic peer-checked:bg-basilic peer-checked:text-white ${FOCUS_RING}`}
          >
            <Check size={17} strokeWidth={3.4} />
          </span>
          <span className={`min-w-0 flex-1 transition-colors ${checked ? 'text-doux' : ''}`}>
            <span className="block font-medium wrap-anywhere">
              <span data-on={checked} className="barre">
                {name}
              </span>
            </span>
            {ingredient && (
              <span className="block text-sm text-doux">
                <span className={packs > 1 && !checked ? 'font-bold text-encre' : ''}>{packs} ×</span> {ingredient.pack.label}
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
          className={`-mr-2 min-h-11 shrink-0 rounded-lg px-2 tabular-nums ${checked ? 'text-doux' : ''}`}
        >
          <span className={isCustom ? 'rounded bg-etiquette px-1 text-encre' : ''}>{cost === null ? 'Prix' : formatEuros(cost)}</span>
        </button>
      </div>
      {editing && (
        <div className="animate-apparait">
          {ingredient && <p className="mb-2 text-sm text-doux">Tes repas en demandent {formatQty(qty, ingredient.unit)}.</p>}
          {children}
        </div>
      )}
    </li>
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
  // Absent de la plupart des navigateurs d'ordinateur : il reste alors « Copier ».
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
  const isFull = checkedCount === lines.length && lines.length > 0
  const visible = hideChecked ? lines.filter((line) => !isChecked(line)) : lines

  /** Applique un changement, puis place le focus sur `target` : la ligne d'origine a pu disparaître. */
  const changeThenFocus = (change, target) => {
    flushSync(change)
    const element = typeof target === 'function' ? target() : document.getElementById(target)
    element?.focus({ preventScroll: true })
  }

  const toggle = (line, box) => {
    if (!hideChecked) return onToggle(line)
    const boxes = [...listRef.current.querySelectorAll('[data-article]')]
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
              setStatus(`${name} déplacé dans Déjà chez moi.`)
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
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl leading-tight font-extrabold">
          {isFull ? 'Tout est dans le chariot' : `${checkedCount} sur ${plural(lines.length, 'article')}`}
        </h2>
        <div className="flex gap-2">
          {canShare && (
            <button type="button" onClick={share} className={ROUND}>
              <Share2 size={18} aria-hidden="true" />
              Partager
            </button>
          )}
          <button type="button" onClick={copy} className={canShare ? 'touche flex size-11 items-center justify-center rounded-full bg-creux' : ROUND}>
            {copyState === 'done' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            <span aria-live="polite" className={canShare && copyState !== 'failed' ? 'sr-only' : ''}>
              {{ idle: canShare ? 'Copier la liste' : 'Copier', done: 'Copiée', failed: 'Refusée' }[copyState]}
            </span>
          </button>
        </div>
      </div>
      <ProgressBar label="Articles dans le chariot" percent={lines.length === 0 ? 100 : (checkedCount / lines.length) * 100} valueText={`${checkedCount} sur ${lines.length}`} className="mt-3 h-1" />
      <p role="status" className="sr-only">
        {status}
      </p>

      <div ref={listRef} className="mt-6 flex flex-col gap-7">
        {groupByAisle(visible).map((group) => (
          <section key={group.aisle} aria-label={group.aisle}>
            <h3 className="flex items-baseline justify-between text-sm font-semibold text-doux">
              {group.aisle}
              {group.lines.some((line) => line.cost !== null) && <span className="font-medium tabular-nums">{formatEuros(totalCost(group.lines))}</span>}
            </h3>
            <ul>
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
                  {editingId === line.id && editorFor(line)}
                </Row>
              ))}
            </ul>
          </section>
        ))}
        {visible.length === 0 && (
          <p className="animate-apparait text-lg font-medium">{lines.length === 0 ? 'Rien à acheter : tu as déjà tout.' : 'Plus rien à prendre, tu peux passer en caisse.'}</p>
        )}
      </div>

      <div id="liste-outils" tabIndex={-1} className="mt-6 outline-none">
        <AddArticle onAdd={onAddExtra} />
        <div className="border-t border-trait py-1">
          <Switch checked={hideChecked} onChange={setHideChecked}>
            Masquer ce qui est coché
          </Switch>
        </div>
        {stock.length > 0 && (
          <Fold id="deja-en-stock" title="Déjà chez moi" value={plural(stock.length, 'article')}>
            <ul>
              {stock.map(({ ingredient, qty }) => (
                <li key={ingredient.id} className="flex min-h-13 items-center justify-between gap-3">
                  <span className="min-w-0">
                    {ingredient.name} <span className="text-sm text-doux">({formatQty(qty, ingredient.unit)})</span>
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
        <p className="border-t border-trait pt-4 text-sm text-pretty text-doux">
          Prix estimés : touche un prix pour le corriger, ou pour dire que tu en as déjà. Le sel et le poivre ne sont pas comptés.
        </p>
      </div>
    </>
  )
}
