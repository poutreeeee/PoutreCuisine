import { describe, expect, it } from 'vitest'
import { formatEuros, formatQty, formatSize, plural } from './format.js'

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

  it('nomme la taille d’une assiette', () => {
    const names = [0.5, 0.75, 1, 1.25, 1.5, 2].map((size) => plain(formatSize(size)))
    expect(names).toEqual(['½ portion', '¾ de portion', '1 portion', '1 portion ¼', '1 portion ½', '2 portions'])
  })

  it('accorde les mots', () => {
    expect(plural(1, 'recette')).toBe('1 recette')
    expect(plural(3, 'recette')).toBe('3 recettes')
    expect(plural(3, 'repas')).toBe('3 repas')
  })
})
