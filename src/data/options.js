export const STORES = [
  { id: 'lidl', name: 'Lidl' },
  { id: 'leclerc', name: 'E.Leclerc' },
  { id: 'carrefour', name: 'Carrefour' },
  { id: 'auchan', name: 'Auchan' },
]

// Les repas d'une journée. `share` : part des calories du jour ; `kind` : famille de recettes où piocher ;
// `now` et `until` : comment l'appeler le jour même, et jusqu'à quelle heure il est à venir.
export const SLOTS = [
  { id: 'petit_dejeuner', name: 'Petit-déjeuner', short: 'Petit-déj', share: 0.25, kind: 'petit_dejeuner', now: 'Ce matin', until: 10.5 },
  { id: 'dejeuner', name: 'Déjeuner', short: 'Déjeuner', share: 0.35, kind: 'repas', now: 'Ce midi', until: 14.5 },
  { id: 'collation', name: 'Collation', short: 'Collation', share: 0.1, kind: 'collation', now: 'Cet après-midi', until: 18 },
  { id: 'diner', name: 'Dîner', short: 'Dîner', share: 0.3, kind: 'repas', now: 'Ce soir', until: 24 },
]

export const STARTS = [
  { id: 'aujourdhui', name: "Aujourd'hui" },
  { id: 'demain', name: 'Demain' },
  { id: 'lundi', name: 'Lundi' },
]

export const EQUIPMENT = [
  { id: 'plaques', name: 'Plaques', method: 'À la poêle' },
  { id: 'four', name: 'Four', method: 'Au four' },
  { id: 'airfryer', name: 'Airfryer', method: "À l'airfryer" },
  { id: 'micro_ondes', name: 'Micro-ondes', method: 'Au micro-ondes' },
]

export const FILTERS = [
  { id: 'proteine', name: 'Riche en protéines' },
  { id: 'vegetarien', name: 'Végétarien' },
  { id: 'rapide', name: 'Rapide (< 20 min)' },
]

// Familles d'aliments à écarter d'un coup. `families` renvoie au champ `family` des ingrédients.
export const FAMILIES = [
  { id: 'famille:porc', name: 'Porc', families: ['porc'] },
  { id: 'famille:viande', name: 'Toutes les viandes', families: ['viande', 'porc'] },
  { id: 'famille:poisson', name: 'Poisson et crevettes', families: ['poisson'] },
  { id: 'famille:oeuf', name: 'Œufs', families: ['oeuf'] },
  { id: 'famille:lait', name: 'Produits laitiers', families: ['lait'] },
  { id: 'famille:noix', name: 'Cacahuètes, amandes et noix', families: ['noix'] },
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

// Ingrédients qu'on a le plus souvent chez soi, proposés en premier dans le frigo.
export const STAPLES = [
  'oeuf', 'riz', 'penne', 'spaghetti', 'pomme_de_terre', 'oignon', 'ail', 'carotte', 'tomate', 'courgette',
  'huile_olive', 'huile_tournesol', 'beurre', 'lait', 'emmental', 'jambon', 'poulet', 'thon', 'pain_de_mie',
  'yaourt', 'moutarde', 'vinaigre',
]

export const GOALS = [
  { id: 'perdre', name: 'Perdre du poids', verb: 'perdre du poids' },
  { id: 'stable', name: 'Garder mon poids', verb: 'garder ton poids' },
  { id: 'muscle', name: 'Prendre du muscle', verb: 'prendre du muscle' },
]

export const SEXES = [
  { id: 'femme', name: 'Femme' },
  { id: 'homme', name: 'Homme' },
  { id: 'neutre', name: 'Sans préciser' },
]

export const ACTIVITIES = [
  { id: 'assis', name: 'Plutôt assis', detail: 'Bureau, peu de marche', factor: 1.2 },
  { id: 'leger', name: 'Un peu actif', detail: 'Marche ou sport 1 à 3 fois par semaine', factor: 1.375 },
  { id: 'actif', name: 'Actif', detail: 'Sport 3 à 5 fois par semaine', factor: 1.55 },
  { id: 'intense', name: 'Très actif', detail: 'Sport presque chaque jour ou métier physique', factor: 1.725 },
]

export const BUDGET = { min: 5, sliderMax: 200, max: 999 }
export const DAYS = { min: 1, max: 14 }
export const PEOPLE = { min: 1, max: 10 }
export const PORTIONS = { min: 1, max: 40 }
// Une assiette ajustée : `size` multiplie l'accompagnement, `protein` la source de protéines.
export const SIZE = { min: 0.5, max: 2.5, step: 0.05 }
export const PROTEIN = { min: 0.5, max: 2.5 }
export const AGE = { min: 18, max: 90 }
export const HEIGHT = { min: 140, max: 210 }
export const WEIGHT = { min: 40, max: 180 }
export const GOAL_KCAL = { min: 1200, max: 5000 }
export const GOAL_PROTEIN = { min: 40, max: 300 }
export const MAX_PRICE_CENTS = 99999

const find = (list) => (id) => list.find((item) => item.id === id)
export const slotOf = find(SLOTS)
export const goalOf = find(GOALS)
export const storeName = (id) => find(STORES)(id)?.name ?? id
