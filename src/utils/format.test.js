import { describe, expect, it } from 'vitest'
import { formatEuros, formatQty, plural, shoppingListText } from './format.js'
import { buildCart } from './planner.js'

// Intl utilise des espaces insécables : on les normalise pour comparer.
const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('format', () => {
  it('écrit les montants et les quantités à la française', () => {
    expect(plain(formatEuros(1234))).toBe('12,34 €')
    expect(plain(formatQty(200, 'g'))).toBe('200 g')
    expect(plain(formatQty(1250, 'g'))).toBe('1,25 kg')
    expect(plain(formatQty(10, 'ml'))).toBe('10 ml')
    expect(plain(formatQty(130, 'ml'))).toBe('13 cl')
    expect(plain(formatQty(0.5, 'pièce'))).toBe('½')
    expect(plain(formatQty(2.25, 'pièce'))).toBe('2 ¼')
    expect(plain(formatQty(1.5, 'cube'))).toBe('1 ½ cube')
    expect(plain(formatQty(4, 'tranche'))).toBe('4 tranches')
  })

  it('accorde les mots', () => {
    expect(plural(1, 'recette')).toBe('1 recette')
    expect(plural(3, 'recette')).toBe('3 recettes')
    expect(plural(3, 'repas')).toBe('3 repas')
  })

  it('produit une liste texte groupée par rayon', () => {
    const { items, total } = buildCart(['toast_avocat_oeuf'], 'lidl')
    expect(plain(shoppingListText({ items, total, storeId: 'lidl', meals: 1, people: 1 }))).toBe(
      [
        'Liste de courses Lidl (1 repas pour 1 personne)',
        '',
        'FRUITS & LÉGUMES',
        '- Avocat : 1 × pièce, 0,95 €',
        '- Citron : 1 × pièce, 0,39 €',
        '- Tomate : 1 × pièce (≈ 120 g), 0,35 €',
        '',
        'ÉPICERIE',
        '- Pain de mie : 1 × paquet 500 g (≈ 20 tranches), 1,09 €',
        '',
        'FRAIS',
        '- Œufs : 1 × boîte de 6, 1,65 €',
        '',
        'Total estimé : 4,43 €',
      ].join('\n'),
    )
  })
})
