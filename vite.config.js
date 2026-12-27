import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import serviceWorker from './service-worker.config.js'

// GitHub Pages sert l'app sous https://<compte>.github.io/<dépôt>/.
// Dans GitHub Actions, le nom du dépôt est lu automatiquement ; ailleurs on
// utilise le nom par défaut. En développement, l'app reste à la racine.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'PoutreCuisine'
const pagesBase = repo.endsWith('.github.io') ? '/' : `/${repo}/`

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? pagesBase : '/',
  plugins: [react(), tailwindcss(), serviceWorker()],
}))
