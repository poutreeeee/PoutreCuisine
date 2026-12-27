import { useEffect, useState } from 'react'

/**
 * Deux écrans, « home » et « plan », reliés à l'historique du navigateur pour
 * que le bouton retour du téléphone ramène au formulaire au lieu de quitter l'app.
 */
export function useView(startOnPlan) {
  const [view, setView] = useState(startOnPlan ? 'plan' : 'home')

  useEffect(() => {
    // Sinon le navigateur restaure l'ancien défilement par-dessus le retour en haut de page.
    window.history.scrollRestoration = 'manual'
    const inHistory = window.history.state?.view ?? 'home'
    if (startOnPlan && inHistory !== 'plan') window.history.pushState({ view: 'plan' }, '')
    if (!startOnPlan && inHistory === 'plan') window.history.replaceState({ view: 'home' }, '')
    // Uniquement au démarrage.
  }, [])

  useEffect(() => {
    const onPopState = (event) => setView(event.state?.view ?? 'home')
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])

  const openPlan = () => {
    window.history.pushState({ view: 'plan' }, '')
    setView('plan')
  }
  const goHome = () => window.history.back()

  return { view, openPlan, goHome }
}
