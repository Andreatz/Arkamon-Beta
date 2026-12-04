/**
 * Uscite delle mappe locali (4 dicembre 2026, richiesta dell'utente): dal pallino d'uscita il giocatore
 * raggiunge con un movimento il luogo scritto sull'uscita, senza passare dalla mappa principale.
 *
 * - Costa un movimento, come un passo sulla mappa o un passaggio verso un luogo nascosto.
 * - Valgono le strade bloccate della mappa principale fra i due luoghi; da un luogo nascosto si
 *   controlla la strada dal suo luogo d'origine (la Parte 2 del Percorso 15 esce come il Percorso 15).
 * - I luoghi nascosti richiedono le stesse condizioni del passaggio (le medaglie per la Lega).
 * - Nella mappa d'arrivo il giocatore compare sul pallino la cui uscita riporta da dove viene; se non
 *   c'è (o è chiuso), all'ingresso della mappa. Gli eventi all'arrivo di quel pallino partono subito.
 *
 * Logica pura: la scena applica la patch in un'unica transazione.
 */
import { getLocalMap } from '@/data/localMaps'
import { canEnterHiddenLocation, getHiddenLocation } from '@/data/secretLocation'
import { mainRoadBlock, localRoadBlocks } from '@/engine/roadBlocks'
import { consumaAzione } from '@/engine/turnoOverworld'
import { getLocalMapNode } from '@/engine/localMapMovement'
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

/** Pallino d'arrivo: l'uscita della mappa di destinazione che riporta a uno dei luoghi di provenienza. */
export function exitArrivalNode(map: LocalMapDefinition, exits: Readonly<Record<string, string>>, from: readonly string[], closed: ReadonlySet<string> = new Set()): string {
  const back = map.nodes.find((node) => !closed.has(node.id) && from.includes(exits[node.id] ?? ''))
  return back?.id ?? getLocalMapNode(map, undefined).id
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
  const destination = exitsOf(map)[node]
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
  const arrival = exitArrivalNode(target, exitsOf(target), origin ? [here, origin] : [here], closed)
  const moved = { ...state, ...patch, [positionKey]: { ...state[positionKey], [destination]: arrival } } as LocalExitState
  const events = resolveArrivalInteractions(moved, interactions, playerId, destination, arrival)
  return {
    ok: true, message: `Verso ${placeLabel(destination)}.`, destination,
    patch: { ...patch, [positionKey]: moved[positionKey], ...events.patch },
    notices: events.notices,
  }
}
