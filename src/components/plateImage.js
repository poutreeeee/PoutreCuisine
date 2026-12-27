import { Fragment } from 'react'
import { seedOf, seeded } from '../utils/random.js'
import { createTools, Layer } from './food.jsx'

// Une assiette compte des centaines de formes. Plutôt que de les confier à la page, on en fait
// une image une fois pour toutes : le téléphone n'a plus qu'un élément à afficher et à déplacer.

const KEEP_CASE = new Set(['viewBox', 'pathLength'])
const attribute = (name) => (KEEP_CASE.has(name) ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))

/** Écrit en texte SVG les éléments dessinés par food.jsx (balises et fragments seulement). */
export function toSvg(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (Array.isArray(node)) return node.map(toSvg).join('')
  if (typeof node !== 'object') return String(node)
  const { children, ...attributes } = node.props
  if (node.type === Fragment) return toSvg(children)
  const written = Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${attribute(name)}="${value}"`)
  return `<${node.type}${written.join('')}>${toSvg(children)}</${node.type}>`
}

const CERAMIC = {
  assiette: { light: '#ffffff', shade: '#dde5e1', well: '#f6f8f7', deep: '#e3eae6' },
  bol: { light: '#3f9198', shade: '#1f5f66', well: '#266b72', deep: '#17494f' },
}

const gradient = (id, stops, extra = 'cx="0.36" cy="0.3" r="0.85"') =>
  `<radialGradient id="${id}" ${extra}>${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</radialGradient>`

export function drawPlate(recipeId, layers) {
  const isBowl = /^(bol|soupe)/.test(layers[0])
  const { light, shade, well, deep } = CERAMIC[isBowl ? 'bol' : 'assiette']
  const tools = createTools(seeded(seedOf(recipeId)))
  // Les couches se partagent les places libres : elles se dessinent dans l'ordre.
  const food = layers.map((name) => `<g filter="url(#pose)">${toSvg(Layer({ name, tools }))}</g>`).join('')
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -101 208 208" width="416" height="416">',
    '<defs>',
    gradient('bord', [[0, light], [0.62, light], [1, shade]]),
    gradient('fond', [[0, well], [0.7, well], [1, deep]], 'cx="0.56" cy="0.6" r="0.62"'),
    gradient('ombre', [[0, '#14231d'], [0.86, '#14231d'], [1, '#14231d']], ''),
    // Chaque aliment porte une ombre sur celui du dessous.
    '<filter id="pose" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0.8" dy="2.4" stdDeviation="1.6" flood-color="#1c1208" flood-opacity="0.38"/></filter>',
    '<filter id="flou" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.4"/></filter>',
    '</defs>',
    '<ellipse cx="1.5" cy="7" rx="91" ry="91" fill="#14231d" opacity="0.26" filter="url(#flou)"/>',
    '<circle r="95" fill="url(#bord)"/>',
    `<circle r="94.4" fill="none" stroke="${shade}" stroke-width="1.2"/>`,
    `<circle r="75.5" fill="url(#fond)" stroke="${deep}" stroke-width="1.6"/>`,
    `<g${isBowl ? '' : ' transform="scale(1.14)"'}>${food}</g>`,
    `<path d="M-76-44A88 88 0 0 1-34-81" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="${isBowl ? 0.4 : 0.95}"/>`,
    '</svg>',
  ].join('')
}

// Assez de pixels pour la plus grande assiette d'un téléphone.
const PIXELS = 720
const urls = new Map()
const waiting = []
let isBusy = false
const whenIdle = window.requestIdleCallback ?? ((run) => setTimeout(run, 200))

/** Remplace un dessin par sa photo : même image, mais le téléphone n'a plus d'ombres à calculer. */
async function photograph(key) {
  const image = new Image(PIXELS, PIXELS)
  image.src = urls.get(key)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PIXELS
  canvas.getContext('2d').drawImage(image, 0, 0, PIXELS, PIXELS)
  const photo = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92))
  if (photo) urls.set(key, URL.createObjectURL(photo))
}

function photographNext() {
  if (isBusy || waiting.length === 0) return
  isBusy = true
  whenIdle(async () => {
    // Un échec n'est pas grave : le dessin reste en place.
    await photograph(waiting.shift()).catch(() => {})
    isBusy = false
    photographNext()
  })
}

/**
 * Adresse de l'image d'une assiette ; `layers` : ses couches, sans ce qui en a été retiré.
 * C'est d'abord un dessin, prêt tout de suite, puis sa photo pour les affichages suivants.
 */
export function plateUrl(recipeId, layers) {
  const key = `${recipeId}|${layers.join()}`
  if (!urls.has(key)) {
    urls.set(key, URL.createObjectURL(new Blob([drawPlate(recipeId, layers)], { type: 'image/svg+xml' })))
    waiting.push(key)
    photographNext()
  }
  return urls.get(key)
}
