import { useEffect, useState } from 'react'

/**
 * Écrans reliés à l'historique du navigateur : « home », « plan » et « bilan » (question
 * par question). Le bouton retour du téléphone revient ainsi d'un cran au lieu de quitter l'app.
 */
export function useView(startOnPlan) {
  const [place, setPlace] = useState({ view: startOnPlan ? 'plan' : 'home', step: 0 })

  useEffect(() => {
    // Sinon le navigateur restaure l'ancien défilement par-dessus le retour en haut de page.
    window.history.scrollRestoration = 'manual'
    const inHistory = window.history.state?.view ?? 'home'
    if (startOnPlan && inHistory !== 'plan') window.history.pushState({ view: 'plan', step: 0 }, '')
    if (!startOnPlan && inHistory !== 'home') window.history.replaceState({ view: 'home', step: 0 }, '')
    // Uniquement au démarrage.
  }, [])

  useEffect(() => {
    const onPopState = (event) => setPlace({ view: event.state?.view ?? 'home', step: event.state?.step ?? 0 })
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [place.view])

  const open = (view, step = 0) => {
    window.history.pushState({ view, step }, '')
    setPlace({ view, step })
  }

  return {
    ...place,
    open,
    back: () => window.history.back(),
    /** Referme le bilan d'un coup, quelle que soit la question en cours. */
    leaveBilan: () => window.history.go(-(place.step + 1)),
  }
}
