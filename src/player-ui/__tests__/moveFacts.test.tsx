import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PokemonMoves } from '../kit'

describe('informazioni sulle mosse del compagno', () => {
  // 5 dicembre 2026: le mosse di danno non hanno effetti secondari; quelle che prima curavano sono attacchi a dadi.
  it.each([
    [53, 'Risveglio verde'], [84, 'Respiro profondo'],
    [85, 'Tocco di pace'], [95, 'Assorbilinfa'],
  ] as const)('mostra %i · %s come attacco a dadi, senza cura', (speciesId, name) => {
    const markup = renderToStaticMarkup(<PokemonMoves pokemon={{ istanzaId: 'move-facts', specieId: speciesId, nome: 'Compagno', livello: 20, hp: 3, xp: 0 }} />)
    const row = markup.split('class="pu-move"').find(part => part.includes(`<strong>${name}</strong>`))!
    expect(row).toMatch(/\d+d6/)
    expect(row).not.toContain('Cura')
  })

  it('conserva dadi e incremento delle mosse offensive e la distinzione degli status puri', () => {
    const markup = renderToStaticMarkup(<PokemonMoves pokemon={{ istanzaId: 'attack-facts', specieId: 1, nome: 'Vyrath', livello: 5, hp: 12, xp: 0 }} />)
    expect(markup).toContain('Soffio')
    expect(markup).toContain('1d6 +1')
    const statuses = renderToStaticMarkup(<PokemonMoves pokemon={{ istanzaId: 'status-facts', specieId: 3, nome: 'Vyrath', livello: 35, hp: 12, xp: 0 }} />)
    expect(statuses).toMatch(/data-move-kind="status"/)
    expect(statuses).toMatch(/>(Paralisi|Sonno|Veleno|Confusione)( · \d+\/10)?</)
  })
})
