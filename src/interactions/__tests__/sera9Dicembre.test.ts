import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hasWonLeague, leagueTrainerIds } from '@/engine/leagueVictory'
import { getLocalMap } from '@/data/localMaps'
import { LOCAL_MAP_ACCESS } from '@/data/localMapExits'
import { canEnterHiddenLocation, getHiddenLocation } from '@/data/secretLocation'
import { getAllenatore } from '@/data'
import { useGameStore } from '@/store/gameStore'
import { DOCUMENT_CONTENT } from '../documentCatalog'
import { roadBlockContextFor } from '../roadBlockRuntime'
import { interactionRequirementMessage } from '../runtime'
import { emptyInteractionProgress } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

// 9 dicembre 2026 (sera, richieste dell'utente): la Lega è una mappa normale.
const store = () => useGameStore.getState()
const doc = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!
beforeEach(() => store().reset())

describe('Lega come mappa normale', () => {
  it('i Superquattro del Database si dividono fra i giocatori in ordine di id', () => {
    expect(leagueTrainerIds(1)).toEqual([332, 334, 336, 338])
    expect(leagueTrainerIds(2)).toEqual([333, 335, 337, 339])
    expect(hasWonLeague({ allenatoriSconfitti: new Set([332, 334, 336]) }, 1)).toBe(false)
    expect(hasWonLeague({ allenatoriSconfitti: new Set([332, 334, 336, 338]) }, 1)).toBe(true)
    expect(hasWonLeague({ allenatoriSconfitti: new Set([332, 334, 336, 338]) }, 2)).toBe(false)
  })

  it('dall’arena si sale alle Sale della Lega, che chiedono le otto medaglie', () => {
    expect(getHiddenLocation('Lega_2')).toEqual({ id: 'Lega_2', origin: 'Lega_Roma', requiresAllGyms: true })
    expect(canEnterHiddenLocation({ allenatoriSconfitti: new Set() }, 'Lega_2')).toBe(false)
    expect(LOCAL_MAP_ACCESS.Lega_Roma.map((access) => [access.place, access.points])).toEqual([['Roma', [1]], ['Lega_2', [2]]])
    expect(LOCAL_MAP_ACCESS.Lega_2.map((access) => [access.place, access.points])).toEqual([['Lega_Roma', [9]]])
    // La sala del Campione sta in cima al corridoio, fra i due lati.
    const map = getLocalMap('Lega_2')!
    expect(map.roads.some((road) => [road.from, road.to].sort().join() === 'n10,n4')).toBe(true)
    expect(map.roads.some((road) => [road.from, road.to].sort().join() === 'n10,n8')).toBe(true)
  })

  it('ogni giocatore sfida i suoi Superquattro in sequenza, poi il Campione facoltativo', () => {
    const halls = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Lega_2')
    expect(halls.map((entry) => [entry.nodeId, entry.action.kind === 'trainer' && entry.action.trainerId, entry.requirements.playerId])).toEqual([
      ['n1', 332, 1], ['n2', 334, 1], ['n3', 336, 1], ['n4', 338, 1],
      ['n5', 333, 2], ['n6', 335, 2], ['n7', 337, 2], ['n8', 339, 2],
      ['n10', 340, 1], ['n10', 340, 2],
    ])
    expect(doc('doc-lega-2-superquattro-1-1').requirements.completedInteractions).toEqual([])
    expect(doc('doc-lega-2-superquattro-1-2').requirements.completedInteractions).toEqual(['doc-lega-2-superquattro-1-1'])
    expect(doc('doc-lega-2-campione-2').requirements.completedInteractions).toEqual(['doc-lega-2-superquattro-2-4'])
    expect(getAllenatore(340)?.squadra.map((slot) => slot.pokemonId)).toEqual([206, 202, 50, 0, 162, 152])

    const state = store()
    const second = doc('doc-lega-2-superquattro-1-2')
    expect(interactionRequirementMessage(state, second, 1)).toBe('Completa prima le tappe precedenti indicate nel diario.')
    const progress = { ...emptyInteractionProgress(), completed1: ['doc-lega-2-superquattro-1-1'] }
    expect(interactionRequirementMessage({ ...state, interactionProgress: progress }, second, 1)).toBeNull()
    expect(interactionRequirementMessage({ ...state, interactionProgress: progress }, second, 2)).not.toBeNull()
  })

  it('chi batte i suoi quattro Superquattro vince la Lega e apre le strade legate alla Lega', () => {
    const winner = { allenatoriSconfitti: new Set([332, 334, 336, 338]), sconfittePalestra: {} }
    const idle = { allenatoriSconfitti: new Set<number>(), sconfittePalestra: {} }
    const league = { players: { 1: { status: 'idle' }, 2: { status: 'idle' } }, winner: null } as never
    const state = { giocatore1: winner, giocatore2: idle, interactionProgress: emptyInteractionProgress(), league }
    expect(roadBlockContextFor(state, 1).leagueWon).toBe(true)
    expect(roadBlockContextFor(state, 2).leagueWon).toBe(false)
  })

  it('l’arena non ha più «Entra nella Lega»', () => {
    expect(doc('doc-lega-roma-arena').dialogue).not.toContain('Entra nella Lega')
    expect(doc('doc-roma-ingresso-lega').dialogue).not.toContain('Entra nella Lega')
  })
})
