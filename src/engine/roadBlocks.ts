/**
 * Strade bloccate (24 novembre 2026): logica pura. Un blocco attivo toglie strade alla mappa
 * principale o a una mappa locale finché il giocatore non soddisfa le condizioni di riapertura.
 */
import type { LocalMapDefinition } from '@data/localMaps'
import { MAIN_MAP_BLOCK_ID, type RoadBlockDefinition } from '@/interactions/types'
import type { StatoGiocatore } from '@/types'

export interface RoadBlockContext {
  gymIds: ReadonlySet<number>
  leagueWon: boolean
  isCompleted: (interactionId: string) => boolean
  routeFiveLocked?: boolean
}

const ASSO_GYM_ID = 233
export const ROUTE_FIVE = 'Percorso_5'
const ROUTE_FIVE_BLOCK: RoadBlockDefinition = {
  id: 'percorso-5-asso', mapId: MAIN_MAP_BLOCK_ID, enabled: true,
  title: 'Percorso 5 bloccato', message: 'Il Percorso 5 si apre dopo aver sconfitto Asso, il capopalestra di Torino.',
  roads: [['Percorso_4', ROUTE_FIVE], ['Percorso_6', ROUTE_FIVE], ['Grosseto', ROUTE_FIVE]], nodes: [],
  unlock: { league: false, gymIds: [ASSO_GYM_ID], completedInteractions: [] },
}

type GymProgress = Pick<StatoGiocatore, 'allenatoriSconfitti'>
export function routeFiveEntryBlock(state: { giocatore1: GymProgress; giocatore2: GymProgress }, destination: string): RoadBlockDefinition | undefined {
  if (destination === ROUTE_FIVE && !state.giocatore1.allenatoriSconfitti.has(ASSO_GYM_ID)
    && !state.giocatore2.allenatoriSconfitti.has(ASSO_GYM_ID)) return ROUTE_FIVE_BLOCK
}

export const roadKey = (a: string, b: string) => a < b ? `${a}|${b}` : `${b}|${a}`

/** Senza condizioni il blocco è permanente (finché la regia non lo disattiva). */
export function isRoadBlockActive(block: RoadBlockDefinition, context: RoadBlockContext): boolean {
  if (!block.enabled) return false
  const unlock = block.unlock
  if (!unlock.league && !unlock.gymIds.length && !unlock.completedInteractions.length) return true
  const open = (!unlock.league || context.leagueWon)
    && unlock.gymIds.every((id) => context.gymIds.has(id))
    && unlock.completedInteractions.every((id) => context.isCompleted(id))
  return !open
}

/** Il primo blocco attivo che chiude la strada fra due luoghi della mappa principale. */
export function mainRoadBlock(blocks: readonly RoadBlockDefinition[], context: RoadBlockContext, from: string, to: string, mainMapId: string): RoadBlockDefinition | undefined {
  if (mainMapId === MAIN_MAP_BLOCK_ID && context.routeFiveLocked && to === ROUTE_FIVE) return ROUTE_FIVE_BLOCK
  const key = roadKey(from, to)
  return blocks.find((block) => block.mapId === mainMapId && block.roads.some(([a, b]) => roadKey(a, b) === key) && isRoadBlockActive(block, context))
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
