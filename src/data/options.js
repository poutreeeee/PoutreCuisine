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
// Boissons, Hygiène & Entretien et Divers ne servent qu'aux articles ajoutés à la main.
export const AISLES = [
  'Fruits & Légumes',
  'Épicerie',
  'Conserves',
  'Boissons',
  'Hygiène & Entretien',
  'Divers',
  'Frais',
  'Surgelés',
]

// Ingrédients qu'on a le plus souvent d'avance, proposés en premier dans « Déjà chez moi ».
export const STAPLES = [
  'riz', 'spaghetti', 'penne', 'semoule', 'lentilles', 'oeuf', 'lait', 'beurre',
  'huile_tournesol', 'huile_olive', 'vinaigre', 'moutarde', 'sauce_soja',
  'tomates_concassees', 'concentre_tomate', 'oignon', 'ail', 'pomme_de_terre',
  'bouillon', 'curry', 'cumin', 'paprika', 'herbes',
]

export const BUDGET = { min: 5, sliderMax: 200, max: 999 }
export const MEALS = { min: 1, max: 14 }
export const PEOPLE = { min: 1, max: 10 }
export const PORTIONS = { min: 1, max: 40 }
export const MEALS_PER_DAY = { min: 1, max: 5 }
export const GOAL_KCAL = { min: 500, max: 6000 }
export const GOAL_PROTEIN = { min: 10, max: 400 }
export const MAX_PRICE_CENTS = 99999

export const storeName = (id) => STORES.find((s) => s.id === id)?.name ?? id
