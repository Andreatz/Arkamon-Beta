import { useGameStore } from '@/store/gameStore'
import { useInteractionStore } from '@/interactions/interactionStore'
import { interactionCatalogForBackup } from '@/interactions/interactionRecovery'
import { useBattleArchiveStore } from '@/components/battle/battleArchiveStore'
import { collectedGymCount } from '@/interactions/runtime'
import { placeLabel } from '@/utils/placeLabel'
import { isSaveRecord, type GameSaveState } from './gamePersistence'
import { serializeGameBackup, validateGameBackup } from './gameBackup'
import { restoreGameBackup } from './restoreGameBackup'

/**
 * Slot di salvataggio nel gioco (5 dicembre 2026, richiesta dell'utente). Il salvataggio automatico resta: gli
 * slot sono copie con nome della partita, da salvare e caricare dal menu Partita → Salvataggio e dal titolo.
 *
 * Ogni slot contiene lo stesso file del backup scaricabile (campagna, interazioni, strade bloccate e archivio
 * delle battaglie), quindi si carica con lo stesso ripristino, che conserva la partita sostituita nel
 * «salvataggio precedente». Gli slot stanno in IndexedDB, che ha spazio per più file da qualche MB; non sono
 * nei backup e restano su questo computer (o browser).
 */
export const SAVE_SLOT_COUNT = 6
const DATABASE = 'arkamon-save-slots'
const STORE = 'slots'

export interface SaveSlotSummary {
  players: { name: string; location: string; medals: number; team: number; level: number }[]
  activePlayer: 1 | 2
  battle: boolean
}
export interface SaveSlotRecord { slot: number; name: string; savedAt: string; summary: SaveSlotSummary; data: string }

/** Archivio degli slot: IndexedDB nel gioco, una mappa nei test. */
export interface SaveSlotStorage {
  list(): Promise<SaveSlotRecord[]>
  get(slot: number): Promise<SaveSlotRecord | undefined>
  put(record: SaveSlotRecord): Promise<void>
  remove(slot: number): Promise<void>
}

export function slotSummary(state: GameSaveState): SaveSlotSummary {
  return {
    players: [state.giocatore1, state.giocatore2].map((player) => {
      const world = state[player.id === 1 ? 'posizione1' : 'posizione2']
      const levels = player.squadra.map((pokemon) => pokemon.livello)
      return { name: player.nome || `Giocatore ${player.id}`, location: placeLabel(world.luogo ?? 'Pordenone'), medals: collectedGymCount(player),
        team: player.squadra.length, level: levels.length ? Math.max(...levels) : 0 }
    }),
    activePlayer: state.giocatoreAttivo,
    battle: state.battaglia !== null,
  }
}

function validRecord(value: unknown): value is SaveSlotRecord {
  return isSaveRecord(value) && Number.isInteger(value.slot) && Number(value.slot) >= 1 && Number(value.slot) <= SAVE_SLOT_COUNT
    && typeof value.name === 'string' && typeof value.savedAt === 'string' && typeof value.data === 'string' && isSaveRecord(value.summary)
    && Array.isArray(value.summary.players)
}

/** Salva la partita attuale nello slot indicato, sostituendo quello che c'era. */
export async function saveToSlot(slot: number, name: string, storage: SaveSlotStorage = indexedDbSlots(), now = new Date()): Promise<SaveSlotRecord> {
  if (!Number.isInteger(slot) || slot < 1 || slot > SAVE_SLOT_COUNT) throw new Error('Slot di salvataggio non valido.')
  const state = useGameStore.getState()
  if (state.challengeContext) throw new Error('Torna alla campagna prima di salvare in uno slot.')
  const interactions = useInteractionStore.getState()
  const data = serializeGameBackup(state, now, interactionCatalogForBackup(interactions.interactions), useBattleArchiveStore.getState(), interactions.roadBlocks)
  const record: SaveSlotRecord = { slot, name: name.trim().slice(0, 40) || `Salvataggio ${slot}`, savedAt: now.toISOString(), summary: slotSummary(state), data }
  await storage.put(record)
  return record
}

/** Carica uno slot: sostituisce la partita attuale, che resta nel «salvataggio precedente». */
export async function loadFromSlot(slot: number, storage: SaveSlotStorage = indexedDbSlots()): Promise<{ ok: true } | { ok: false; error: string }> {
  const record = await storage.get(slot)
  if (!record) return { ok: false, error: 'Questo slot è vuoto.' }
  const validation = validateGameBackup(record.data)
  if (!validation.ok) return { ok: false, error: `Lo slot non si può caricare: ${validation.error}` }
  const result = restoreGameBackup(validation.preview)
  return result.ok ? { ok: true } : { ok: false, error: result.error }
}

export async function listSlots(storage: SaveSlotStorage = indexedDbSlots()): Promise<SaveSlotRecord[]> {
  return (await storage.list()).filter(validRecord).sort((a, b) => a.slot - b.slot)
}

// ------------------------------------------------------------------ IndexedDB

let database: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Gli slot di salvataggio non sono disponibili in questo browser.'))
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'slot' }) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => { database = null; reject(request.error ?? new Error('Non riesco ad aprire gli slot di salvataggio.')) }
  })
  return database
}
function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const request = action(transaction.objectStore(STORE))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error('Spazio di salvataggio non disponibile.'))
  }))
}

export function indexedDbSlots(): SaveSlotStorage {
  return {
    list: () => run('readonly', (store) => store.getAll() as IDBRequest<SaveSlotRecord[]>),
    get: (slot) => run('readonly', (store) => store.get(slot) as IDBRequest<SaveSlotRecord | undefined>).then((value) => validRecord(value) ? value : undefined),
    put: (record) => run('readwrite', (store) => store.put(record)).then(() => undefined),
    remove: (slot) => run('readwrite', (store) => store.delete(slot)).then(() => undefined),
  }
}
