import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OPENING_LABORATORY_NODE, OPENING_TOWN_ID, isOpeningPhase, openingResumeScene } from '@data/openingTown'
import { getLocalMap } from '@data/localMaps'
import { creaIstanza, useGameStore } from '@store/gameStore'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})

const store = () => useGameStore.getState()

/** Un turno a Pordenone: due movimenti e poi il passaggio all'altro giocatore. */
function walk(playerId: 1 | 2, nodes: string[]) {
  for (const node of nodes) expect(store().muoviAvatarMappaLocale(playerId, OPENING_TOWN_ID, node), `${playerId} → ${node}`).toBe(true)
}

describe('apertura a Pordenone (28 novembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    expect(store().avviaAperturaPordenone()).toBe(true)
  })

  it('la nuova partita comincia nelle case dei giocatori, prima del laboratorio', () => {
    const state = store()
    expect(state.scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: OPENING_TOWN_ID } })
    expect(state.posizione1.luogo).toBe(OPENING_TOWN_ID)
    expect(state.posizione2.luogo).toBe(OPENING_TOWN_ID)
    expect(state.posizioniLocali1[OPENING_TOWN_ID]).toBe('n1')
    expect(state.posizioniLocali2[OPENING_TOWN_ID]).toBe('n2')
    expect(state.turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(isOpeningPhase(state)).toBe(true)
    // Dal punto di vista della rete il laboratorio dista due strade da ciascuna casa.
    const map = getLocalMap(OPENING_TOWN_ID)!
    expect(map.roads.some(road => road.from === 'n3' && road.to === OPENING_LABORATORY_NODE)).toBe(true)
    expect(map.roads.some(road => road.from === 'n4' && road.to === OPENING_LABORATORY_NODE)).toBe(true)
  })

  it('il laboratorio si apre solo quando entrambi sono arrivati al Punto 5', () => {
    walk(1, ['n3', 'n5'])
    expect(store().entraNelLaboratorioIniziale()).toBe(false)
    expect(openingResumeScene(store())).toEqual({ scena: 'citta', payload: { luogo: OPENING_TOWN_ID } })
    expect(store().passaTurnoMappaLocale()).toBe(true)
    walk(2, ['n4', 'n5'])
    expect(openingResumeScene(store())).toEqual({ scena: 'laboratorio' })
    expect(store().entraNelLaboratorioIniziale()).toBe(true)
    expect(store().scenaCorrente.scena).toBe('laboratorio')
    // Dopo gli starter la mappa principale riparte dal giocatore 1 con il turno intero.
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(store().giocatoreAttivo).toBe(1)
  })

  it('dopo gli starter Pordenone non si riapre: è il punto di partenza della mappa principale', () => {
    expect(store().apriMappaLocale(1, OPENING_TOWN_ID)).toBe(true)
    const starter = creaIstanza(1, 5)!
    useGameStore.setState(state => ({ giocatore1: { ...state.giocatore1, squadra: [starter] } }))
    expect(isOpeningPhase(store())).toBe(false)
    expect(store().apriMappaLocale(1, OPENING_TOWN_ID)).toBe(false)
    expect(store().entraNelLaboratorioIniziale()).toBe(false)
  })

  it('i salvataggi precedenti senza posizioni a Pordenone riprendono dal laboratorio', () => {
    store().reset()
    expect(isOpeningPhase(store())).toBe(false)
    expect(openingResumeScene(store())).toEqual({ scena: 'laboratorio' })
  })
})
