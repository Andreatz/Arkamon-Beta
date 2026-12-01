import type { OggettoId } from '@/types'

export type InteractionScope = 'player' | 'shared'
export interface InteractionRequirements {
  gymIds: number[]
  minLevel: number
  minCoins: number
  items: Partial<Record<OggettoId, number>>
  completedInteractions: string[]
}
export interface InteractionResources {
  coins: number
  items: Partial<Record<OggettoId, number>>
}
/** Perdita di monete e oggetti (furto, multa, prova fallita): si toglie solo ciò che il giocatore possiede. */
export interface InteractionLoss {
  coins: number
  /** Percentuale delle monete possedute, sommata alle monete fisse. */
  coinsPercent: number
  items: Partial<Record<OggettoId, number>>
}
export type InteractionAction =
  | { kind: 'dialogue' }
  | { kind: 'heal' }
  | { kind: 'shop' }
  | { kind: 'trainer'; trainerId: number }
  | { kind: 'bush'; bush: string }
  | { kind: 'encounter'; speciesId: number; level: number }
  // 29 novembre 2026: azioni per i contenuti del documento «Interazioni».
  /** Fermo (carcere di Torino): il giocatore salta i prossimi `turns` turni. */
  | { kind: 'hold'; turns: number }
  /** Viaggio (traghetto, funivia): porta il giocatore su un pallino di un altro luogo dipinto. */
  | { kind: 'travel'; mapId: string; nodeId: string }
  /** Furto o multa: toglie monete e oggetti senza richiederli prima. */
  | { kind: 'penalty'; loss: InteractionLoss }
  /** Prova col dado: riuscita con un tiro ≥ `target`; la ricompensa va alla riuscita, la perdita e il fermo al fallimento. */
  | { kind: 'check'; die: 6 | 20; target: number; successText: string; failureText: string; failure: InteractionLoss; failureHoldTurns: number }
/**
 * Quando parte l'interazione: con il comando «Interagisci» (consuma l'azione) oppure da sola,
 * appena il giocatore arriva sul pallino (non consuma azioni, salvo il fermo che chiude il turno).
 */
export type InteractionTrigger = 'interact' | 'arrival'
/** Attività possibili all'arrivo: niente battaglie, negozi o viaggi a sorpresa. */
export const ARRIVAL_ACTION_KINDS: readonly InteractionAction['kind'][] = ['dialogue', 'heal', 'hold', 'penalty', 'check']
export function emptyLoss(): InteractionLoss { return { coins: 0, coinsPercent: 0, items: {} } }
export interface InteractionDefinition {
  id: string
  mapId: string
  nodeId: string
  title: string
  dialogue: string
  /**
   * Esito (1° dicembre 2026): testo mostrato solo a chi completa l'interazione (giornale comprato,
   * informazione dell'allenatore, risposta di un indovinello). La scheda del pallino mostra solo `dialogue`.
   */
  outcome?: string
  scope: InteractionScope
  enabled: boolean
  repeatable: boolean
  requirements: InteractionRequirements
  cost: InteractionResources
  reward: InteractionResources
  action: InteractionAction
  /** Assente nei cataloghi precedenti al 29 novembre 2026: vale «interact». */
  trigger?: InteractionTrigger
  /** Solo per gli eventi all'arrivo: partono quando anche l'altro giocatore è già in questo luogo. */
  arrivalNeedsBothPlayers?: boolean
}
/** Mappa principale come destinazione di un blocco stradale (le strade fra luoghi). */
export const MAIN_MAP_BLOCK_ID = 'mappa-principale'
/** Condizioni di riapertura: tutte quelle indicate devono essere soddisfatte dal giocatore. Nessuna = chiusura permanente. */
export interface RoadBlockUnlock {
  /** Il giocatore ha vinto la Lega. */
  league: boolean
  gymIds: number[]
  completedInteractions: string[]
}
/**
 * Strada bloccata (24 novembre 2026). Sulla mappa principale `roads` collega due luoghi; nelle mappe
 * locali collega due pallini e `nodes` elenca i pallini in cui non si può entrare.
 */
export interface RoadBlockDefinition {
  id: string
  mapId: string
  title: string
  message: string
  enabled: boolean
  roads: [string, string][]
  nodes: string[]
  unlock: RoadBlockUnlock
}
export interface InteractionCatalog {
  version: 1
  interactions: InteractionDefinition[]
  roadBlocks?: RoadBlockDefinition[]
  /** Versione dei dati del gioco (rinomine dei luoghi): evita migrazioni ripetute. */
  dataVersion?: number
  /** Revisione dei contenuti del gioco già ricevuti dal catalogo. */
  builtInRevision?: number
}
export interface InteractionLogEntry {
  interactionId: string
  title: string
  mapId: string
  nodeId: string
  message: string
}
export interface PendingInteractionBattle {
  interactionId: string
  playerId: 1 | 2
  title: string
  mapId: string
  nodeId: string
  scope: InteractionScope
  reward: InteractionResources
}
export interface InteractionProgress {
  completed1: string[]
  completed2: string[]
  completedShared: string[]
  log1: InteractionLogEntry[]
  log2: InteractionLogEntry[]
  pendingBattle: PendingInteractionBattle | null
  /** Turni ancora da saltare per un fermo (29 novembre 2026). */
  heldTurns1?: number
  heldTurns2?: number
}
export function emptyInteractionProgress(): InteractionProgress {
  return { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null }
}
export function interactionTrigger(definition: Pick<InteractionDefinition, 'trigger'>): InteractionTrigger {
  return definition.trigger === 'arrival' ? 'arrival' : 'interact'
}
export function newInteractionDefinition(mapId: string, nodeId: string, id: string): InteractionDefinition {
  return {
    id, mapId, nodeId, title: '', dialogue: '', scope: 'player', enabled: true, repeatable: false,
    requirements: { gymIds: [], minLevel: 0, minCoins: 0, items: {}, completedInteractions: [] },
    cost: { coins: 0, items: {} }, reward: { coins: 0, items: {} }, action: { kind: 'dialogue' },
  }
}
export function newRoadBlockDefinition(mapId: string, id: string): RoadBlockDefinition {
  return { id, mapId, title: '', message: '', enabled: true, roads: [], nodes: [], unlock: { league: false, gymIds: [], completedInteractions: [] } }
}
