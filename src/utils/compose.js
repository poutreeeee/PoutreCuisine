import { createKitchen } from './catalog.js'
import { composeMenu } from './planner.js'

// Bien plus que le calcul le plus long : au-delà, le fil séparé ne répondra plus.
const PATIENCE_MS = 12_000

// null : pas encore demandé ; false : refusé par ce téléphone.
let worker = null
// Demandes en cours : { id: { request, resolve, reject } }
const pending = new Map()
let lastId = 0

const composeHere = ({ kitchen, ...options }) => composeMenu({ ...options, kitchen: createKitchen(kitchen) })

/** Le fil séparé ne marche pas : tout ce qui attend est calculé sur place, et la suite aussi. */
function giveUp() {
  if (worker) worker.terminate()
  worker = false
  for (const { request, resolve, reject } of pending.values()) {
    try {
      resolve(composeHere(request))
    } catch (error) {
      reject(error)
    }
  }
  pending.clear()
}

/** Charge le calcul d'avance, pour qu'il réponde tout de suite. */
export function prepareCompose() {
  if (worker !== null) return
  try {
    worker = new Worker(new URL('../compose.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, result } }) => {
      pending.get(id)?.resolve(result)
      pending.delete(id)
    }
    worker.onerror = giveUp
  } catch {
    worker = false
  }
}

/** composeMenu sans bloquer l'écran. `request.kitchen` contient les réglages de createKitchen. */
export function compose(request) {
  prepareCompose()
  return new Promise((resolve, reject) => {
    if (!worker) return resolve(composeHere(request))
    const id = ++lastId
    pending.set(id, { request, resolve, reject })
    worker.postMessage({ id, ...request })
    setTimeout(() => pending.has(id) && giveUp(), PATIENCE_MS)
  })
}
