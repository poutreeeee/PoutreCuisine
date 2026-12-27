import { createKitchen } from './utils/catalog.js'
import { composeMenu } from './utils/planner.js'

// Le calcul tourne à part : l'écran reste fluide pendant que le menu se compose.
self.onmessage = ({ data: { id, kitchen, ...options } }) => {
  self.postMessage({ id, result: composeMenu({ ...options, kitchen: createKitchen(kitchen) }) })
}
