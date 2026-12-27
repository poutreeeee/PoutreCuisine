import { useRef } from 'react'
import { RotateCcw } from 'lucide-react'

export default function ResetWeek({ onReset }) {
  const dialogRef = useRef(null)
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current.showModal()}
        className="mx-auto mt-6 flex min-h-12 items-center gap-2 rounded-lg px-4 font-semibold text-doux"
      >
        <RotateCcw size={18} aria-hidden="true" />
        Réinitialiser la semaine
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="reset-titre"
        aria-describedby="reset-texte"
        className="m-auto w-[min(26rem,calc(100%-2.5rem))] rounded-3xl bg-fond p-5 text-encre backdrop:bg-encre/60"
      >
        <h2 id="reset-titre" className="font-display text-xl font-bold text-balance">
          Réinitialiser la semaine ?
        </h2>
        <p id="reset-texte" className="mt-2 text-pretty">
          Tes repas, les articles ajoutés et les cases cochées seront effacés. Tes prix corrigés, tes goûts, ton
          bilan et ton stock sont conservés.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current.close()}
            className="touche min-h-12 rounded-xl bg-basilic-clair font-semibold text-basilic"
          >
            Annuler
          </button>
          <button type="button" onClick={onReset} className="touche min-h-12 rounded-xl bg-alerte font-semibold text-white">
            Réinitialiser
          </button>
        </div>
      </dialog>
    </>
  )
}
