/**
 * Uscite delle mappe locali (4 dicembre 2026, richiesta dell'utente): dal pallino d'uscita il giocatore
 * raggiunge con un movimento il luogo scritto sull'uscita, senza passare dalla mappa principale.
 *
 * - Costa un movimento, come un passo sulla mappa o un passaggio verso un luogo nascosto.
 * - Valgono le strade bloccate della mappa principale fra i due luoghi; da un luogo nascosto si
 *   controlla la strada dal suo luogo d'origine (la Parte 2 del Percorso 15 esce come il Percorso 15).
 * - I luoghi nascosti richiedono le stesse condizioni del passaggio (le medaglie per la Lega).
 * - Nella mappa d'arrivo il giocatore compare sull'accesso verso il luogo da cui viene, nella sua corsia
 *   (`localMapArrival`); se non c'è (o è chiuso), all'ingresso del documento. Gli eventi all'arrivo partono subito.
 *
 * Logica pura: la scena applica la patch in un'unica transazione.
 */
import { getLocalMap } from '@/data/localMaps'
import { canEnterHiddenLocation, getHiddenLocation } from '@/data/secretLocation'
import { mainRoadBlock, localRoadBlocks } from '@/engine/roadBlocks'
import { consumaAzione } from '@/engine/turnoOverworld'
import { getLocalMapNode } from '@/engine/localMapMovement'
import { localMapArrivalGroup } from '@/data/localMapExits'
import { mainMapPosition } from '@/save/gamePersistence'
import { placeLabel } from '@/utils/placeLabel'
import type { LocalMapDefinition } from '@/data/localMaps/types'
import { roadBlockContextFor, type RoadBlockState } from './roadBlockRuntime'
import { resolveArrivalInteractions, type InteractionNotice, type InteractionPatch, type InteractionRuntimeState } from './runtime'
import { MAIN_MAP_BLOCK_ID, type InteractionDefinition, type RoadBlockDefinition } from './types'

export type LocalExitState = InteractionRuntimeState & RoadBlockState
/** Uscite di una mappa (pallino → luogo), con le modifiche della regia. */
export type ExitsOf = (map: LocalMapDefinition) => Readonly<Record<string, string>>

export interface LocalExitResult {
  ok: boolean
  message: string
  destination?: string
  patch?: InteractionPatch
  notices?: InteractionNotice[]
}

/**
 * Ingresso di chi apre la mappa locale appena arrivato dalla mappa principale (5 dicembre 2026): l'accesso verso
 * il luogo di provenienza, nella corsia del giocatore, saltando i pallini chiusi; dopo il pallino d'arrivo gli
 * altri pallini dello stesso accesso, per gli eventi all'arrivo. Senza mappa: undefined.
 */
export function entryNodeFor(state: LocalExitState, playerId: 1 | 2, luogo: string, roadBlocks: readonly RoadBlockDefinition[]): string[] | undefined {
  const map = getLocalMap(luogo)
  if (!map) return undefined
  const from = state[playerId === 1 ? 'posizione1' : 'posizione2'].provenienza
  const closed = localRoadBlocks(roadBlocks, roadBlockContextFor(state, playerId), luogo).nodes
  return localMapArrivalGroup(map, [from, getHiddenLocation(from)?.origin], playerId, closed)
}

/**
 * Deviazioni (7 dicembre 2026, richiesta dell'utente): finché la strada verso il luogo dell'uscita è chiusa,
 * l'uscita porta al luogo indicato qui (dal Percorso 4, con il Percorso 5 chiuso fino ad Asso, al Percorso 6).
 */
export const EXIT_DETOURS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Percorso_4: { Percorso_5: 'Percorso_6' },
  Percorso_6: { Percorso_5: 'Percorso_4' },
}

/** Il luogo in cui porta davvero un'uscita, con le deviazioni delle strade chiuse. */
export function localExitDestination(state: LocalExitState, playerId: 1 | 2, here: string, destination: string, roadBlocks: readonly RoadBlockDefinition[]): string {
  const detour = EXIT_DETOURS[here]?.[destination]
  if (!detour) return destination
  const context = roadBlockContextFor(state, playerId)
  if (!mainRoadBlock(roadBlocks, context, here, destination, MAIN_MAP_BLOCK_ID)) return destination
  return mainRoadBlock(roadBlocks, context, here, detour, MAIN_MAP_BLOCK_ID) ? destination : detour
}

export function resolveLocalExit(
  state: LocalExitState, playerId: 1 | 2, exitsOf: ExitsOf,
  roadBlocks: readonly RoadBlockDefinition[], interactions: readonly InteractionDefinition[],
): LocalExitResult {
  const world = state[playerId === 1 ? 'posizione1' : 'posizione2']
  const here = world.mappaId === 'mappa-principale' ? world.luogo : undefined
  const map = here ? getLocalMap(here) : undefined
  if (!here || !map) return { ok: false, message: 'Nessuna uscita da qui.' }
  if (state.giocatoreAttivo !== playerId || state.turnoOverworld.giocatoreAttivo !== playerId || state.turnoOverworld.azioniRimaste <= 0)
    return { ok: false, message: 'Non restano movimenti in questo turno.' }
  const positionKey = playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'
  const node = getLocalMapNode(map, state[positionKey][here]).id
  const written = exitsOf(map)[node]
  const destination = written ? localExitDestination(state, playerId, here, written, roadBlocks) : written
  if (!destination || destination === here) return { ok: false, message: 'Questo pallino non porta fuori dal luogo.' }
  const player = state[playerId === 1 ? 'giocatore1' : 'giocatore2']
  if (getHiddenLocation(destination) && !canEnterHiddenLocation(player, destination)) return { ok: false, message: `${placeLabel(destination)} non è ancora accessibile.` }
  const context = roadBlockContextFor(state, playerId)
  const origin = getHiddenLocation(here)?.origin
  const block = mainRoadBlock(roadBlocks, context, here, destination, MAIN_MAP_BLOCK_ID)
    ?? (origin ? mainRoadBlock(roadBlocks, context, origin, destination, MAIN_MAP_BLOCK_ID) : undefined)
  if (block) return { ok: false, message: `${block.title}: ${block.message}` }

  const turnoOverworld = consumaAzione(state.turnoOverworld, 'movimento')
  const patch: InteractionPatch = { [playerId === 1 ? 'posizione1' : 'posizione2']: mainMapPosition(destination), turnoOverworld, giocatoreAttivo: playerId }
  const target = getLocalMap(destination)
  if (!target) return { ok: true, message: `Verso ${placeLabel(destination)}.`, destination, patch }
  const closed = localRoadBlocks(roadBlocks, context, destination).nodes
  const [arrival, ...siblings] = localMapArrivalGroup(target, [here, origin], playerId, closed)
  const moved = { ...state, ...patch, [positionKey]: { ...state[positionKey], [destination]: arrival } } as LocalExitState
  const events = resolveArrivalInteractions(moved, interactions, playerId, destination, [arrival, ...siblings])
  return {
    ok: true, message: `Verso ${placeLabel(destination)}.`, destination,
    patch: { ...patch, [positionKey]: moved[positionKey], ...events.patch },
    notices: events.notices,
  }
}
