import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import './index.css'
import App from './App.jsx'
import { TasteProvider } from './hooks/useTaste.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TasteProvider>
      <App />
    </TasteProvider>
  </StrictMode>,
)

// Hors ligne : seulement sur la version publiée, pour ne pas figer les fichiers en développement.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Refusé en navigation privée sur certains navigateurs : l'app marche alors avec le réseau.
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
  })
}
