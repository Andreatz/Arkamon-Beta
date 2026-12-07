import { describe, expect, it } from 'vitest'
import arkadexTexts from '../arkadexTexts.json'
import { POKEMON_BASE } from '../index'
import { getArkadexText } from '../arkadexTexts'

describe('testi dell’Arkadex', () => {
  it('hanno una voce per ogni specie, nello stesso ordine e con lo stesso nome', () => {
    expect(arkadexTexts.specie.map((entry) => [entry.id, entry.nome])).toEqual(POKEMON_BASE.map((specie) => [specie.id, specie.nome]))
  })

  it('mostra le descrizioni del Database per tutte le specie conosciute', () => {
    expect(POKEMON_BASE.every((specie) => !!getArkadexText(specie.id))).toBe(true)
    expect(getArkadexText(1)).toContain('Piccolo e pieno di energie')
    expect(getArkadexText(9999)).toBeUndefined()
  })
})
