import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Check, Copy, Pencil, Share2 } from 'lucide-react'
import { storeName } from '../data/options.js'
import { copyText } from '../utils/clipboard.js'
import { formatEuros, formatQty, plural } from '../utils/format.js'
import { estimatedPrice } from '../utils/planner.js'
import { groupByAisle, shoppingListText, totalCost } from '../utils/shopping.js'
import AddArticle from './AddArticle.jsx'
import { Fold, Switch } from './Controls.jsx'
import PriceEditor from './PriceEditor.jsx'

const ACTION = 'min-h-11 font-semibold text-basilic underline underline-offset-4'
const SHARE_BUTTON =
  'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-basilic px-4 font-semibold sm:flex-none sm:px-6'


function Row({ line, checked, isCustom, onToggle, onEdit, editing, children }) {
  const { id, name, packs, cost, qty, ingredient } = line
  return (
    <li>
      <div className="flex items-center gap-2">
        <label className="relative flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2">
          <input type="checkbox" data-article checked={checked} onChange={onToggle} className="peer sr-only" />
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-md border-2 border-doux/50 text-transparent peer-checked:border-basilic peer-checked:bg-basilic peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basilic"
          >
            <Check size={18} strokeWidth={3} />
          </span>
          <span className={`min-w-0 flex-1 ${checked ? 'text-doux line-through' : ''}`}>
            <span className="block font-semibold wrap-anywhere">{name}</span>
            {ingredient && (
              <span className="block text-sm text-doux">
                <span className={packs > 1 ? 'font-bold text-encre' : ''}>{packs} ×</span> {ingredient.pack.label},{' '}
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
      {editing && children}
    </li>
  )
}

export default function ShoppingList({
  plan,
  market,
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
    const boxes = () => [...listRef.current.querySelectorAll('[data-article]')]
    const position = boxes().indexOf(box)
    changeThenFocus(
      () => onToggle(line),
      () => boxes()[position] ?? boxes().at(-1),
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
        cents={market.priceOf(id)}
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
        {market.isCustom(id) && (
          <button type="button" className={ACTION} onClick={() => closeEditor(id, () => onPrice(id, null))}>
            Revenir à {formatEuros(estimatedPrice(id, plan.storeId))}
          </button>
        )}
      </PriceEditor>
    )
  }

  return (
    <>
      <div className="flex gap-2">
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
        <div className="rounded-xl bg-white px-4 py-1.5">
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
            <ul className="divide-y divide-trait rounded-xl bg-white px-4">
              {group.lines.map((line) => (
                <Row
                  key={line.id}
                  line={line}
                  checked={isChecked(line)}
                  isCustom={Boolean(line.ingredient) && market.isCustom(line.id)}
                  onToggle={(event) => toggle(line, event.target)}
                  editing={editingId === line.id}
                  onEdit={() => setEditingId(editingId === line.id ? null : line.id)}
                >
                  {editorFor(line)}
                </Row>
              ))}
            </ul>
          </section>
        ))}
        {visible.length === 0 && (
          <p className="rounded-xl bg-basilic-clair p-4 font-semibold text-basilic">
            {lines.length === 0 ? 'Rien à acheter : tu as déjà tout.' : 'Tout est dans le chariot.'}
          </p>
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
