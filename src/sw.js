/* global FILES, VERSION */
// Service worker : toute l'app est gardée sur l'appareil, elle s'ouvre donc sans réseau.
// FILES ({ chemin: empreinte }) et VERSION sont ajoutés au build par service-worker.config.js.

const PREFIX = 'poutrecuisine-'
const CACHE = PREFIX + VERSION

const urlOf = (path) => new URL(path, self.registration.scope).href

async function download() {
  const cache = await caches.open(CACHE)
  await Promise.all(
    Object.entries(FILES).map(async ([path, integrity]) => {
      // L'empreinte refuse un fichier d'une autre version (site en cours de mise à jour) :
      // l'installation échoue, l'ancienne version reste en place et le navigateur réessaiera.
      const response = await fetch(urlOf(path), { cache: 'reload', integrity })
      if (!response.ok) throw new Error(`${path} : ${response.status}`)
      await cache.put(urlOf(path), response)
    }),
  )
  await self.skipWaiting()
}

async function cleanUp() {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)))
  await self.clients.claim()
}

async function respond(request) {
  const cache = await caches.open(CACHE)
  const url = request.mode === 'navigate' ? urlOf('index.html') : request.url
  return (await cache.match(url, { ignoreVary: true })) ?? fetch(request)
}

self.addEventListener('install', (event) => event.waitUntil(download()))
self.addEventListener('activate', (event) => event.waitUntil(cleanUp()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) event.respondWith(respond(request))
})
