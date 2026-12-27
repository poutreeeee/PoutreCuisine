import { describe, expect, it } from 'vitest'
import ingredients from '../data/ingredients.json'
import { createKitchen, recipes } from './catalog.js'
import { buildCart } from './planner.js'
import { describePlan, groupByAisle, parsePrice, shoppingListText, toLines, totalCost } from './shopping.js'

// Intl utilise des espaces insécables : on les normalise pour comparer.
const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')

const lidl = createKitchen({ storeId: 'lidl', pantry: ['citron'] })
const toMeals = (ids) => ids.map((recipeId) => ({ day: 0, slot: 'diner', recipeId, portions: 1, size: 1 }))
const extras = [
  { id: 'article-1', name: 'Lessive', aisle: 'Hygiène & Entretien', cents: 750 },
  { id: 'article-2', name: 'Bananes', aisle: 'Fruits & Légumes', cents: null },
]

describe('liste de courses', () => {
  it('garde tous les articles une fois groupés par rayon', () => {
    const { items } = buildCart(toMeals(recipes.map((r) => r.id)), createKitchen({ storeId: 'auchan' }))
    const lines = toLines(items, extras)
    expect(groupByAisle(lines).flatMap((g) => g.lines)).toHaveLength(ingredients.length + 2)
  })

  it('produit un texte propre, avec les articles manuels et sans le stock', () => {
    const plan = { storeId: 'lidl', days: 1, people: 1, meals: toMeals(['toast_avocat_oeuf']) }
    const lines = toLines(buildCart(plan.meals, lidl).items, extras)
    expect(plain(shoppingListText(lines, plan))).toBe(
      [
        'Liste de courses Lidl (1 repas sur 1 jour pour 1 personne)',
        '',
        'FRUITS & LÉGUMES',
        '- Avocat : 1 × pièce, 0,95 €',
        '- Bananes',
        '- Tomate : 1 × pièce (≈ 120 g), 0,35 €',
        '',
        'ÉPICERIE',
        '- Pain de mie : 1 × paquet 500 g (≈ 20 tranches), 1,09 €',
        '',
        'HYGIÈNE & ENTRETIEN',
        '- Lessive, 7,50 €',
        '',
        'FRAIS',
        '- Œufs : 1 × boîte de 6, 1,65 €',
        '',
        'Total estimé : 11,54 €',
      ].join('\n'),
    )
  })

  it('ignore les articles sans prix dans le total', () => {
    expect(totalCost(toLines([], extras))).toBe(750)
  })

  it('décrit le plan par repas, jours et convives', () => {
    expect(describePlan({ days: 7, people: 2, meals: Array(14) })).toBe('14 repas sur 7 jours pour 2 personnes')
  })
})

describe('parsePrice', () => {
  it('lit les prix saisis à la française', () => {
    expect(['1,29', '1.29 €', '2', '0,5', ' 12,00 ', '0'].map(parsePrice)).toEqual([129, 129, 200, 50, 1200, 0])
  })
  it('refuse le reste', () => {
    expect(['', 'abc', '1,299', '-2', '1,2,3', '12345', ','].map(parsePrice)).toEqual(Array(7).fill(null))
  })
})
