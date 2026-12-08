import type { OggettoId } from '@/types'

export type InteractionScope = 'player' | 'shared'
export interface InteractionRequirements {
  gymIds: number[]
  minLevel: number
  minCoins: number
  items: Partial<Record<OggettoId, number>>
  completedInteractions: string[]
  /** 1° dicembre 2026: anche l'altro giocatore deve trovarsi sullo stesso pallino (Mercato Nero, sfide 1 contro 1). */
  withOtherPlayer?: boolean
  /** 5 dicembre 2026: solo per questo giocatore (il passante snob di Milano ha una battuta per ciascuno). Per l'altro non compare. */
  playerId?: 1 | 2
  /**
   * 7 dicembre 2026 (sera): numero minimo di medaglie, di qualunque palestra (Arena di Pescara: almeno 5). In una sfida fra
   * i giocatori vale per entrambi.
   */
  minGyms?: number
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
  /**
   * `coins` (1° dicembre 2026): monete in più o in meno rispetto alla vincita o alla sconfitta normale
   * (Mauro e Sofia non pagano, Matteo il politico toglie 80 monete, Salvatore ruba il doppio).
   */
  | { kind: 'trainer'; trainerId: number; coins?: TrainerCoinAdjustment }
  | { kind: 'bush'; bush: string }
  | { kind: 'encounter'; speciesId: number; level: number
    /** Battaglia senza cattura (7 dicembre 2026, Draghi Leggendari dell'Etna): l'Arkamon si sconfigge, non si cattura. */
    noCapture?: boolean }
  // 29 novembre 2026: azioni per i contenuti del documento «Interazioni».
  /** Fermo (carcere di Torino): il giocatore salta i prossimi `turns` turni. */
  | { kind: 'hold'; turns: number }
  /** Viaggio (traghetto, funivia): porta il giocatore su un pallino di un altro luogo dipinto. */
  | { kind: 'travel'; mapId: string; nodeId: string
    /** Biglietto che vale per sempre (7 dicembre 2026): chi lo possiede viaggia gratis, gli altri pagano il costo e lo ricevono. */
    ticket?: OggettoId }
  /** Furto o multa: toglie monete e oggetti senza richiederli prima. */
  | { kind: 'penalty'; loss: InteractionLoss }
  /** Prova col dado: riuscita con un tiro ≥ `target`; la ricompensa va alla riuscita, la perdita e il fermo al fallimento. */
  | { kind: 'check'; die: 6 | 20; target: number; successText: string; failureText: string; failure: InteractionLoss; failureHoldTurns: number }
  // 1° dicembre 2026
  /** Sfida 1 contro 1 fra i due giocatori, sullo stesso pallino. Chi interagisce è lo sfidante. */
  | { kind: 'duel'; rewards: DuelRewards }
  /** Riepilogo della gara fra i due giocatori (Mhanz a Palermo): medaglie, catture, allenatori, volantini. */
  | { kind: 'recap' }
  /**
   * Prova fuori dal gioco (7 dicembre 2026, volantini «Affare o Fuffa?»): i giocatori la fanno dal vivo e il riquadro
   * ha soltanto «Successo» e «Fallimento». Alla riuscita si pagano i costi e arriva il premio; al fallimento nulla cambia
   * di risorse. In entrambi i casi l'interazione è fatta (consuma l'azione e, se non è ripetibile, si chiude).
   */
  | { kind: 'manual'; successText: string; failureText: string }
/**
 * Quando parte l'interazione: con il comando «Interagisci» (consuma l'azione) oppure da sola,
 * appena il giocatore arriva sul pallino (non consuma azioni, salvo il fermo che chiude il turno).
 */
export type InteractionTrigger = 'interact' | 'arrival' | 'victory' | 'capture'
/**
 * Monete aggiunte (o tolte, se negative) alla vincita o alla sconfitta normale contro un allenatore.
 * Le monete del giocatore non scendono mai sotto zero.
 */
export interface TrainerCoinAdjustment { win: number; loss: number }
/** Premi di una sfida fra i giocatori: per esito (vincitore e sconfitto) e per ruolo (chi sfida e chi è sfidato). */
export interface DuelRewards {
  winner: InteractionResources
  loser: InteractionResources
  challenger: InteractionResources
  opponent: InteractionResources
}
export function emptyDuelRewards(): DuelRewards {
  return { winner: { coins: 0, items: {} }, loser: { coins: 0, items: {} }, challenger: { coins: 0, items: {} }, opponent: { coins: 0, items: {} } }
}
/**
 * Eventi automatici. «arrival»: all'arrivo sul pallino. «victory» (1° dicembre 2026): dopo una battaglia vinta,
 * avviata da un'interazione dello stesso pallino (il furto del mezzo a Foggia). «capture»: alla cattura di una
 * delle specie di `captureSpecies`, ovunque (la gara delle Fusioni del Prof).
 * Attività possibili in automatico: niente battaglie, negozi o viaggi a sorpresa.
 */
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
  /** Solo per gli eventi «capture»: specie che li fanno partire. */
  captureSpecies?: number[]
  /** 5 dicembre 2026: la ricompensa va a entrambi i giocatori (Poggio fuori dalla prima palestra), una sola volta se condivisa. */
  rewardBothPlayers?: boolean
}
/** L'interazione riguarda questo giocatore (requisito `playerId`). */
export function interactionVisibleTo(definition: Pick<InteractionDefinition, 'requirements'>, playerId: 1 | 2): boolean {
  return !definition.requirements.playerId || definition.requirements.playerId === playerId
}
/** Mappa principale come destinazione di un blocco stradale (le strade fra luoghi). */
export const MAIN_MAP_BLOCK_ID = 'mappa-principale'
/** Condizioni di riapertura: tutte quelle indicate devono essere soddisfatte dal giocatore. Nessuna = chiusura permanente. */
export interface RoadBlockUnlock {
  /** Il giocatore ha vinto la Lega. */
  league: boolean
  gymIds: number[]
  completedInteractions: string[]
  /** Basta una di queste interazioni (8 dicembre 2026): l'arrivo a Roma dalla Via Vittoria, un pallino per giocatore. */
  anyCompletedInteractions?: string[]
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
  /** Monete in più o in meno a fine battaglia (allenatori del documento). */
  coins?: TrainerCoinAdjustment
  /** Sfida fra i giocatori: premi e giocatore sfidato. */
  duel?: { rewards: DuelRewards; opponentId: 1 | 2 }
  /** Interazione ripetibile (sfida libera): il completamento non si registra. */
  repeatable?: boolean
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
  return definition.trigger === 'arrival' || definition.trigger === 'victory' || definition.trigger === 'capture' ? definition.trigger : 'interact'
}
/**
 * Nome dell'interazione mostrato prima di averla aperta (5 dicembre 2026, niente spoiler): senza quello che c'è dopo
 * i due punti, così «Oggetto a terra: Pozione Max» resta «Oggetto a terra» finché il giocatore non lo raccoglie.
 */
export function interactionPublicTitle(title: string): string {
  return title.split(':')[0].trim() || title
}
/** Gli eventi che partono da soli (all'arrivo, dopo una vittoria, a una cattura). */
export function isAutomaticTrigger(trigger: InteractionTrigger): boolean {
  return trigger !== 'interact'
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

/** Sfida libera fra i giocatori (1° dicembre 2026): id riservato, mai salvato nel catalogo. */
export const FREE_DUEL_ID = 'duello-libero'
/** Identificatore della sfida libera di una mappa locale (7 dicembre 2026). */
export const freeDuelId = (mapId: string) => `${FREE_DUEL_ID}-${mapId}`
/**
 * Definizione sintetica della sfida libera: su qualunque pallino dove si trovano entrambi i giocatori, senza premi.
 * Dal 7 dicembre 2026 (richiesta dell'utente) una sola sfida per mappa locale, per tutta la partita e per entrambi
 * i giocatori, comunque finisca. Consuma il turno come ogni interazione.
 */
export function freeDuelDefinition(mapId: string, nodeId: string): InteractionDefinition {
  return {
    id: freeDuelId(mapId), mapId, nodeId, title: 'Sfida 1 contro 1',
    dialogue: '',
    scope: 'shared', enabled: true, repeatable: false,
    requirements: { gymIds: [], minLevel: 0, minCoins: 0, items: {}, completedInteractions: [], withOtherPlayer: true },
    cost: { coins: 0, items: {} }, reward: { coins: 0, items: {} },
    action: { kind: 'duel', rewards: emptyDuelRewards() },
  }
}
