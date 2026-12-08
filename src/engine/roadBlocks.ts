/**
 * Strade bloccate (24 novembre 2026): logica pura. Un blocco attivo toglie strade alla mappa
 * principale o a una mappa locale finché il giocatore non soddisfa le condizioni di riapertura.
 */
import type { LocalMapDefinition } from '@data/localMaps'
import type { RoadBlockDefinition } from '@/interactions/types'
import { isHiddenLocation } from '@/data/secretLocation'
import { getAdjacentMainMapNodes } from '@/data/mainMapRoads'

export interface RoadBlockContext {
  gymIds: ReadonlySet<number>
  leagueWon: boolean
  isCompleted: (interactionId: string) => boolean
}

export const roadKey = (a: string, b: string) => a < b ? `${a}|${b}` : `${b}|${a}`

/** Senza condizioni il blocco è permanente (finché la regia non lo disattiva). */
export function isRoadBlockActive(block: RoadBlockDefinition, context: RoadBlockContext): boolean {
  if (!block.enabled) return false
  const unlock = block.unlock
  const any = unlock.anyCompletedInteractions ?? []
  if (!unlock.league && !unlock.gymIds.length && !unlock.completedInteractions.length && !any.length) return true
  const open = (!unlock.league || context.leagueWon)
    && unlock.gymIds.every((id) => context.gymIds.has(id))
    && unlock.completedInteractions.every((id) => context.isCompleted(id))
    && (!any.length || any.some((id) => context.isCompleted(id)))
  return !open
}

/**
 * Luogo chiuso da un blocco (7 dicembre 2026): quando il blocco chiude due o più strade che hanno un solo luogo in
 * comune (tutte le strade del Percorso 5), oppure la sola strada verso un luogo nascosto, quel luogo è chiuso. Chi ci
 * si trova già può uscirne; nessuno può entrarci.
 */
export function closedPlaceOf(block: RoadBlockDefinition): string | undefined {
  // 7 dicembre 2026 (sera): una porta verso un luogo nascosto (luoghi leggendari) chiude il luogo nascosto. Chi c'è
  // arrivato col teletrasporto dell'Etna ne esce; da fuori non si entra.
  const hidden = block.roads.length === 1 ? block.roads[0].find((place) => isHiddenLocation(place)) : undefined
  if (hidden) return hidden
  // 7 dicembre 2026 (notte): un luogo di cui il blocco chiude tutte le strade (il Percorso 3 sopra Milano) è chiuso; chi c'è già ne esce.
  const closedKeys = new Set(block.roads.map(([a, b]) => roadKey(a, b)))
  const deadEnd = [...new Set(block.roads.flat())].filter((place) => {
    const adjacent = getAdjacentMainMapNodes(place)
    return adjacent.length > 0 && adjacent.every((other) => closedKeys.has(roadKey(place, other)))
  })
  if (deadEnd.length === 1) return deadEnd[0]
  if (block.roads.length < 2) return undefined
  const common = block.roads.slice(1).reduce<string[]>((places, [a, b]) => places.filter((place) => place === a || place === b), [...block.roads[0]])
  return common.length === 1 ? common[0] : undefined
}

/** Il primo blocco attivo che chiude la strada fra due luoghi della mappa principale. */
export function mainRoadBlock(blocks: readonly RoadBlockDefinition[], context: RoadBlockContext, from: string, to: string, mainMapId: string): RoadBlockDefinition | undefined {
  const key = roadKey(from, to)
  return blocks.find((block) => block.mapId === mainMapId && block.roads.some(([a, b]) => roadKey(a, b) === key)
    && closedPlaceOf(block) !== from && isRoadBlockActive(block, context))
}

export interface LocalRoadBlocks {
  roads: Set<string>
  nodes: Set<string>
  active: RoadBlockDefinition[]
}

export function localRoadBlocks(blocks: readonly RoadBlockDefinition[], context: RoadBlockContext, mapId: string): LocalRoadBlocks {
  const active = blocks.filter((block) => block.mapId === mapId && isRoadBlockActive(block, context))
  return {
    roads: new Set(active.flatMap((block) => block.roads.map(([a, b]) => roadKey(a, b)))),
    nodes: new Set(active.flatMap((block) => block.nodes)),
    active,
  }
}

/** Una strada è chiusa se è bloccata o porta in un pallino chiuso (diverso da quello in cui si trova il giocatore). */
export function isLocalRoadClosed(blocked: LocalRoadBlocks, from: string, to: string, current?: string): boolean {
  if (blocked.roads.has(roadKey(from, to))) return true
  return (blocked.nodes.has(from) && from !== current) || (blocked.nodes.has(to) && to !== current)
}

/** La mappa percorribile dal giocatore: le strade chiuse spariscono, il disegno resta invariato. */
export function applyLocalRoadBlocks(map: LocalMapDefinition, blocked: LocalRoadBlocks, current?: string): LocalMapDefinition {
  if (!blocked.roads.size && !blocked.nodes.size) return map
  return { ...map, roads: map.roads.filter((road) => !isLocalRoadClosed(blocked, road.from, road.to, current)) }
}

/** Il blocco che spiega perché un pallino adiacente nel disegno non è raggiungibile. */
export function localBlockFor(blocked: LocalRoadBlocks, from: string, to: string): RoadBlockDefinition | undefined {
  const key = roadKey(from, to)
  return blocked.active.find((block) => block.roads.some(([a, b]) => roadKey(a, b) === key) || block.nodes.includes(to))
}
