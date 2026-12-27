export const STORES = [
  { id: 'lidl', name: 'Lidl' },
  { id: 'leclerc', name: 'E.Leclerc' },
  { id: 'carrefour', name: 'Carrefour' },
  { id: 'auchan', name: 'Auchan' },
]

export const FILTERS = [
  { id: 'proteine', name: 'Riche en protéines' },
  { id: 'vegetarien', name: 'Végétarien' },
  { id: 'rapide', name: 'Rapide (< 20 min)' },
]

// Ordre du parcours en magasin : les surgelés en dernier.
export const AISLES = ['Fruits & Légumes', 'Épicerie', 'Conserves', 'Frais', 'Surgelés']

export const BUDGET = { min: 5, sliderMax: 200, max: 999 }
export const MEALS = { min: 1, max: 14 }
export const PEOPLE = { min: 1, max: 10 }

export const storeName = (id) => STORES.find((s) => s.id === id)?.name ?? id
