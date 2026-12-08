import { beforeEach, describe, expect, it, vi } from 'vitest'
import { creaIstanza, useGameStore } from '@/store/gameStore'
import { initialGameSave } from './gamePersistence'
import { listSlots, loadFromSlot, saveToSlot, slotSummary, type SaveSlotRecord, type SaveSlotStorage } from './saveSlots'
import { useBattleArchiveStore, type ArchivedBattle } from '@/components/battle/battleArchiveStore'
import { BATTLE_ARCHIVE_STORAGE_KEY } from '@/components/battle/battleArchiveStore'

const quota = vi.hoisted(() => {
  const values = new Map<string, string>()
  // Limite del browser simulato (caratteri totali): `Infinity` salvo nel test dello spazio pieno.
  const limit = { chars: Infinity }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const used = [...values].reduce((sum, [k, v]) => sum + (k === key ? 0 : v.length), 0)
      if (used + value.length > limit.chars) throw new DOMException('quota', 'QuotaExceededError')
      values.set(key, value)
    },
    removeItem: (key: string) => { values.delete(key) },
  })
  return { limit, values }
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

  it('con lo spazio del browser quasi pieno carica lo slot in modo più leggero (8 dicembre 2026)', async () => {
    const storage = memory()
    // Un archivio delle battaglie lungo: la causa del «Spazio di salvataggio non disponibile».
    const match = (index: number): ArchivedBattle => ({ id: `battaglia-${index}`, title: `Battaglia ${index}`, completedAt: '2026-12-05T10:00:00.000Z', playerId: 1,
      outcome: 'vittoria', location: 'Venezia', battleType: 'Selvatico',
      chronicle: { version: 1, battleId: `battaglia-${index}`, nextSequence: 60, events: Array.from({ length: 50 }, (_, event) => ({
        id: `e-${index}-${event}`, kind: 'attack', title: 'Colpo', messages: ['x'.repeat(700)] })) } as unknown as ArchivedBattle['chronicle'] })
    useBattleArchiveStore.setState({ version: 1, matches: Array.from({ length: 20 }, (_, index) => match(index)) })
    await saveToSlot(3, 'Archivio lungo', storage)
    useGameStore.setState((state) => ({ giocatore1: { ...state.giocatore1, monete: 4321 } }))
    const archiveSize = JSON.stringify(useBattleArchiveStore.getState()).length
    // Basta per la partita, non per il journal con l'archivio due volte e la partita sostituita con l'archivio.
    quota.limit.chars = [...quota.values.values()].reduce((sum, value) => sum + value.length, 0) + archiveSize * 2
    try {
      expect(await loadFromSlot(3, storage)).toEqual({ ok: true })
      expect(useGameStore.getState().giocatore1.monete).toBe(0)
      expect(quota.values.get(BATTLE_ARCHIVE_STORAGE_KEY)).toBeDefined()
    } finally { quota.limit.chars = Infinity }
  })
})
