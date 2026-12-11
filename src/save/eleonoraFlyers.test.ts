import { describe, expect, it } from 'vitest'
import { initialGameSave, normalizeGameSave, serializeGameState } from './gamePersistence'
import { DOCUMENT_CONTENT } from '@/interactions/documentCatalog'
import type { PokemonIstanza } from '@/types'

/** Volantini di Eleonora (11 dicembre 2026, richiesta dell'utente): li ricevono entrambi i giocatori. */
const ID = 'doc-piacenza-volantini'
const pokemon: PokemonIstanza = { istanzaId: 'p1', specieId: 1, nome: 'Vyrath', livello: 20, hp: 30, xp: 0 }

describe('volantini di Eleonora', () => {
  // Il premio per entrambi (rewardBothPlayers) è lo stesso meccanismo di Poggio a Venezia e della mamma a Pordenone.
  it('sono un’interazione condivisa con premio per entrambi', () => {
    expect(DOCUMENT_CONTENT.interactions.find((entry) => entry.id === ID)).toMatchObject({ scope: 'shared', rewardBothPlayers: true, reward: { items: { volantino: 5 } } })
  })

  it('nelle partite in cui li aveva presi uno solo, l’altro li riceve al caricamento, una volta sola', () => {
    const save = initialGameSave()
    const saved = JSON.parse(JSON.stringify(serializeGameState({ ...save,
      giocatore1: { ...save.giocatore1, squadra: [pokemon], inventario: { volantino: 3, 'volantino-consegnato': 2 } },
      giocatore2: { ...save.giocatore2, squadra: [{ ...pokemon, istanzaId: 'p2' }] },
      interactionProgress: { ...save.interactionProgress, completed1: [ID] } })))
    const { state, warnings } = normalizeGameSave(saved)
    expect(state.giocatore2.inventario.volantino).toBe(5)
    expect(state.giocatore1.inventario).toMatchObject({ volantino: 3, 'volantino-consegnato': 2 })
    expect(state.interactionProgress.completedShared).toContain(ID)
    expect(warnings.some((warning) => warning.includes('volantini di Eleonora'))).toBe(true)
    const again = normalizeGameSave(JSON.parse(JSON.stringify(serializeGameState(state))))
    expect(again.state.giocatore2.inventario.volantino).toBe(5)
  })
})
