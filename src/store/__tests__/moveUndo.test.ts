import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OPENING_TOWN_ID } from '@data/openingTown'
import { useGameStore } from '@store/gameStore'
import { undoableMove } from '@store/game/moveUndo'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})

const store = () => useGameStore.getState()
const local = () => store().posizioniLocali1[OPENING_TOWN_ID]

describe('annulla l’ultimo movimento (5 dicembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    expect(store().avviaAperturaPordenone()).toBe(true)
  })

  it('riporta indietro e restituisce il movimento, anche due volte nello stesso turno', () => {
    expect(undoableMove(store())).toBeNull()
    expect(store().muoviAvatarMappaLocale(1, OPENING_TOWN_ID, 'n3')).toBe(true)
    expect(store().muoviAvatarMappaLocale(1, OPENING_TOWN_ID, 'n5')).toBe(true)
    expect(store().turnoOverworld.azioniRimaste).toBe(0)
    expect(store().annullaUltimoMovimento()).toBe(true)
    expect(local()).toBe('n3')
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 1 })
    expect(store().annullaUltimoMovimento()).toBe(true)
    expect(local()).toBe('n1')
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(store().annullaUltimoMovimento()).toBe(false)
  })

  it('non si annulla dopo il passaggio del turno o un altro cambiamento', () => {
    expect(store().muoviAvatarMappaLocale(1, OPENING_TOWN_ID, 'n3')).toBe(true)
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().annullaUltimoMovimento()).toBe(false)
    expect(store().muoviAvatarMappaLocale(2, OPENING_TOWN_ID, 'n4')).toBe(true)
    useGameStore.setState((state) => ({ giocatore2: { ...state.giocatore2, monete: 50 } }))
    expect(store().annullaUltimoMovimento()).toBe(false)
    expect(store().posizioniLocali2[OPENING_TOWN_ID]).toBe('n4')
  })

  it('sulla mappa principale torna al luogo di partenza', () => {
    store().reset()
    const start = store().posizione1.luogo
    expect(store().muoviAvatarMappaPrincipale(1, 'Venezia')).toBe(true)
    expect(store().posizione1.luogo).toBe('Venezia')
    expect(store().annullaUltimoMovimento()).toBe(true)
    expect(store().posizione1.luogo).toBe(start)
    expect(store().turnoOverworld.azioniRimaste).toBe(2)
  })
})
