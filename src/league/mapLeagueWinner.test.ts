import { describe, expect, it } from 'vitest'
import { emptyLeagueState, isLeagueTurnLocked, normalizeLeagueState } from './leagueModel'
import { initialGameSave, normalizeGameSave, serializeGameState } from '@/save/gamePersistence'
import type { PokemonIstanza } from '@/types'

/**
 * Vittoria della Lega come mappa (11 dicembre 2026, richiesta dell'utente): dopo i Superquattro ci si muove
 * ancora, e la vittoria resta dopo aver chiuso e riaperto l'app anche senza configurazione della vecchia schermata.
 */
const pokemon: PokemonIstanza = { istanzaId: 'p1', specieId: 1, nome: 'Vyrath', livello: 60, hp: 50, xp: 0 }
const winningLeague = () => {
  const league = emptyLeagueState()
  return {
    ...league,
    players: { ...league.players, 1: { ...league.players[1], runId: 'lega-mappa-1', status: 'completed' as const, nextStage: 4, completedStages: [0, 1, 2, 3], stageCompleted: true } },
    winner: { playerId: 1 as const, name: 'Maggi', team: [pokemon], runId: 'lega-mappa-1', completedAt: '2026-12-10T20:00:00.000Z' },
  }
}

describe('vittoria della Lega sulle Sale', () => {
  it('non blocca più la campagna', () => {
    expect(isLeagueTurnLocked(winningLeague())).toBe(false)
  })

  it('sopravvive al ricaricamento senza configurazione della vecchia schermata', () => {
    const warnings: string[] = []
    const restored = normalizeLeagueState(JSON.parse(JSON.stringify(winningLeague())), (value) => value as PokemonIstanza, (message) => warnings.push(message))
    expect(warnings).toEqual([])
    expect(restored.players[1].status).toBe('completed')
    expect(restored.winner).toMatchObject({ playerId: 1, name: 'Maggi', runId: 'lega-mappa-1' })
  })

  it('un salvataggio che l’aveva persa ritrova la vittoria di chi ha battuto i suoi quattro Superquattro', () => {
    const save = initialGameSave()
    const saved = JSON.parse(JSON.stringify(serializeGameState({ ...save,
      giocatore1: { ...save.giocatore1, squadra: [pokemon], allenatoriSconfitti: new Set([332, 334, 336, 338]) } })))
    const { state, warnings } = normalizeGameSave(saved)
    expect(state.league.players[1].status).toBe('completed')
    expect(state.league.winner).toMatchObject({ playerId: 1, runId: 'lega-mappa-1' })
    expect(state.league.players[2].status).toBe('idle')
    expect(warnings.some((warning) => warning.includes('vittoria della Lega ripristinata'))).toBe(true)
  })
})
