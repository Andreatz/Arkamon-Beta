import { hasOwnedPokemon } from '@/engine/pokemonOwnership'
import type { PosizioneAvatar, StatoGiocatore } from '@/types'

/**
 * Pordenone, mappa d'apertura (decisioni dell'utente del 28 novembre 2026): la partita comincia
 * qui, prima del laboratorio e della mappa principale. Ogni giocatore parte da casa propria
 * (Punto 1 il giocatore 1, Punto 2 il giocatore 2); il laboratorio del Professore è al Punto 5
 * e si apre quando ci sono arrivati entrambi.
 */
export const OPENING_TOWN_ID = 'Pordenone'
export const OPENING_HOME_NODES = { 1: 'n1', 2: 'n2' } as const
export const OPENING_LABORATORY_NODE = 'n5'

export interface OpeningState {
  giocatore1: Pick<StatoGiocatore, 'squadra' | 'deposito'>
  giocatore2: Pick<StatoGiocatore, 'squadra' | 'deposito'>
  posizione1: PosizioneAvatar
  posizione2: PosizioneAvatar
  posizioniLocali1: Readonly<Record<string, string>>
  posizioniLocali2: Readonly<Record<string, string>>
}

/** Posizioni locali di una nuova partita: ognuno a casa propria. */
export function openingLocalPositions(playerId: 1 | 2): Record<string, string> {
  return { [OPENING_TOWN_ID]: OPENING_HOME_NODES[playerId] }
}

const inOpeningTown = (world: PosizioneAvatar) => world.mappaId === 'mappa-principale' && world.luogo === OPENING_TOWN_ID

/**
 * La campagna è ancora all'apertura: nessuno ha uno starter e la partita è nata a Pordenone.
 * I salvataggi precedenti, senza posizioni a Pordenone, riprendono dal laboratorio come prima.
 */
export function isOpeningPhase(state: OpeningState): boolean {
  return !hasOwnedPokemon(state.giocatore1) && !hasOwnedPokemon(state.giocatore2)
    && state.posizioniLocali1[OPENING_TOWN_ID] !== undefined && state.posizioniLocali2[OPENING_TOWN_ID] !== undefined
    && inOpeningTown(state.posizione1) && inOpeningTown(state.posizione2)
}

/** Entrambi i giocatori sono davanti al laboratorio. */
export function isOpeningLaboratoryReady(state: OpeningState): boolean {
  return isOpeningPhase(state)
    && state.posizioniLocali1[OPENING_TOWN_ID] === OPENING_LABORATORY_NODE
    && state.posizioniLocali2[OPENING_TOWN_ID] === OPENING_LABORATORY_NODE
}

/** Scena da cui riprende «Continua» quando gli starter non sono ancora stati scelti entrambi. */
export function openingResumeScene(state: OpeningState): { scena: 'laboratorio' } | { scena: 'citta'; payload: { luogo: string } } {
  return isOpeningPhase(state) && !isOpeningLaboratoryReady(state)
    ? { scena: 'citta', payload: { luogo: OPENING_TOWN_ID } }
    : { scena: 'laboratorio' }
}
