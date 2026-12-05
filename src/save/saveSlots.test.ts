import { beforeEach, describe, expect, it, vi } from 'vitest'
import { creaIstanza, useGameStore } from '@/store/gameStore'
import { initialGameSave } from './gamePersistence'
import { listSlots, loadFromSlot, saveToSlot, slotSummary, type SaveSlotRecord, type SaveSlotStorage } from './saveSlots'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  })
})

function memory(): SaveSlotStorage & { records: Map<number, SaveSlotRecord> } {
  const records = new Map<number, SaveSlotRecord>()
  return { records, list: async () => [...records.values()], get: async (slot) => records.get(slot),
    put: async (record) => { records.set(record.slot, structuredClone(record)) }, remove: async (slot) => { records.delete(slot) } }
}

describe('slot di salvataggio (5 dicembre 2026)', () => {
  beforeEach(() => {
    const state = initialGameSave()
    state.giocatore1.nome = 'Melia'; state.giocatore2.nome = 'Maggi'
    state.giocatore1.squadra = [creaIstanza(1, 12)!]
    state.giocatore2.squadra = [creaIstanza(5, 9)!]
    state.posizione1 = { ...state.posizione1, luogo: 'Venezia' }
    useGameStore.setState({ ...state, challengeContext: null })
  })

  it('salva la partita attuale con nome e riepilogo e la ricarica', async () => {
    const storage = memory()
    const record = await saveToSlot(2, '  Prima di Milano ', storage, new Date('2026-12-05T10:00:00Z'))
    expect(record).toMatchObject({ slot: 2, name: 'Prima di Milano', savedAt: '2026-12-05T10:00:00.000Z' })
    expect(record.summary.players[0]).toMatchObject({ name: 'Melia', location: 'Venezia', team: 1, level: 12, medals: 0 })
    expect(await listSlots(storage)).toHaveLength(1)

    useGameStore.setState((state) => ({ giocatore1: { ...state.giocatore1, monete: 999, squadra: [] } }))
    expect(await loadFromSlot(2, storage)).toEqual({ ok: true })
    expect(useGameStore.getState().giocatore1.squadra[0].livello).toBe(12)
    expect(useGameStore.getState().giocatore1.monete).toBe(0)
  })

  it('uno slot vuoto o non valido non cambia la partita', async () => {
    const storage = memory()
    expect(await loadFromSlot(1, storage)).toEqual({ ok: false, error: 'Questo slot è vuoto.' })
    await storage.put({ slot: 1, name: 'rotto', savedAt: '2026-12-05T10:00:00Z', summary: slotSummary(useGameStore.getState()), data: '{}' })
    const result = await loadFromSlot(1, storage)
    expect(result.ok).toBe(false)
    expect(useGameStore.getState().giocatore1.nome).toBe('Melia')
    await expect(saveToSlot(7, '', storage)).rejects.toThrow(/non valido/)
  })
})
