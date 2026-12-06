/**
 * Prima sfida di Pordenone (5 dicembre 2026, richiesta dell'utente): appena entrambi i giocatori hanno il
 * loro primo Arkamon, il giocatore 1 sfida il giocatore 2 davanti al laboratorio. Comunque finisca, entrambi
 * gli Arkamon salgono al livello 6; poi si resta a Pordenone, da dove il pallino più in basso porta a Venezia.
 *
 * La sfida passa dal meccanismo delle sfide 1 contro 1 (nessuna EXP né monete del motore) con un id riservato,
 * mai salvato nel catalogo: il completamento condiviso registra che la prima sfida è stata giocata.
 * I salvataggi che avevano già lasciato il laboratorio prima di questa regola non la giocano.
 */
import { OPENING_LABORATORY_NODE, OPENING_TOWN_ID } from '@/data/openingTown'
import { calcolaHPMax } from '@/engine/battleEngine'
import { hasOwnedPokemon } from '@/engine/pokemonOwnership'
import type { PosizioneAvatar, StatoGiocatore } from '@/types'
import { emptyDuelRewards, type InteractionDefinition, type InteractionProgress } from './types'

export const OPENING_DUEL_ID = 'sfida-iniziale-pordenone'
/** Livello degli Arkamon dei due giocatori dopo la prima sfida. */
export const OPENING_DUEL_LEVEL = 6

export function openingDuelDefinition(): InteractionDefinition {
  return {
    id: OPENING_DUEL_ID, mapId: OPENING_TOWN_ID, nodeId: OPENING_LABORATORY_NODE, title: 'Prima sfida',
    dialogue: '', scope: 'shared', enabled: true, repeatable: false,
    requirements: { gymIds: [], minLevel: 0, minCoins: 0, items: {}, completedInteractions: [], withOtherPlayer: true },
    cost: { coins: 0, items: {} }, reward: { coins: 0, items: {} },
    action: { kind: 'duel', rewards: emptyDuelRewards() },
  }
}

export function isOpeningDuelDone(progress: Pick<InteractionProgress, 'completedShared'>): boolean {
  return progress.completedShared.includes(OPENING_DUEL_ID)
}

interface OpeningDuelState {
  giocatore1: Pick<StatoGiocatore, 'squadra' | 'deposito'>
  giocatore2: Pick<StatoGiocatore, 'squadra' | 'deposito'>
  posizione1: PosizioneAvatar
  posizione2: PosizioneAvatar
  posizioniLocali1: Readonly<Record<string, string>>
  posizioniLocali2: Readonly<Record<string, string>>
  interactionProgress: Pick<InteractionProgress, 'completedShared'>
}

const inTown = (world: PosizioneAvatar) => world.mappaId === 'mappa-principale' && world.luogo === OPENING_TOWN_ID

/** Gli starter sono scelti, la partita è nata a Pordenone e la prima sfida non è ancora stata giocata. */
export function isOpeningDuelPending(state: OpeningDuelState): boolean {
  return !isOpeningDuelDone(state.interactionProgress)
    && hasOwnedPokemon(state.giocatore1) && hasOwnedPokemon(state.giocatore2)
    && state.posizioniLocali1[OPENING_TOWN_ID] !== undefined && state.posizioniLocali2[OPENING_TOWN_ID] !== undefined
    && inTown(state.posizione1) && inTown(state.posizione2)
}

/** Dopo la prima sfida gli Arkamon in squadra sotto il livello 6 salgono al 6, con gli HP pieni del nuovo livello. */
export function raiseToOpeningLevel<T extends Pick<StatoGiocatore, 'squadra'>>(player: T): T {
  return { ...player, squadra: player.squadra.map((pokemon) => {
    if (pokemon.livello >= OPENING_DUEL_LEVEL) return pokemon
    const raised = { ...pokemon, livello: OPENING_DUEL_LEVEL, xp: 0 }
    return { ...raised, hp: calcolaHPMax(raised) }
  }) }
}

/** Dopo la prima sfida (documento INTERAZIONI, PORDENONE): il Prof. Arkamon consegna gli Appunti sugli Arkamon. */
export const OPENING_DUEL_PROFESSOR = { title: 'Prof. Arkamon', portrait: 'npc-prof-arkamon' } as const
export function professorAfterDuel(): string {
  return 'Il Professore consegna a entrambi un fascicolo rilegato: gli Appunti sugli Arkamon.\n\n'
    + '«Bravi entrambi, avete stoffa! Adesso però ascoltatemi bene: nell’ultimo periodo avete lavorato fin troppo. '
    + 'Vi ordino ufficialmente di prendervi una vacanza! Portate con voi i miei appunti, viaggiate, esplorate le città '
    + 'e imparate tutto ciò che c’è da sapere sugli Arkamon direttamente sul campo. Ogni tanto vi chiamerò per sapere come procedono le ricerche!»'
}
