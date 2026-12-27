import { createKitchen } from './catalog.js'
import { composeMenu } from './planner.js'

let worker = null
let isBroken = false
let lastId = 0

const start = () => new Worker(new URL('../compose.worker.js', import.meta.url), { type: 'module' })

const composeHere = ({ kitchen, ...options }) => composeMenu({ ...options, kitchen: createKitchen(kitchen) })

/** Charge le calcul d'avance, pour qu'il réponde tout de suite. */
export function prepareCompose() {
  if (worker || isBroken) return
  try {
    worker = start()
  } catch {
    isBroken = true
  }
}

/**
 * composeMenu dans un fil séparé. `request.kitchen` contient les réglages de createKitchen.
 * Si le téléphone refuse ce fil, le calcul se fait sur place.
 */
export function compose(request) {
  prepareCompose()
  if (isBroken) return Promise.resolve(composeHere(request))
  const id = ++lastId
  return new Promise((resolve) => {
    const finish = (result) => {
      worker?.removeEventListener('message', onMessage)
      worker?.removeEventListener('error', onError)
      resolve(result)
    }
    const onMessage = ({ data }) => data.id === id && finish(data.result)
    const onError = () => {
      finish(composeHere(request))
      isBroken = true
      worker = null
    }
    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    worker.postMessage({ id, ...request })
  })
}
