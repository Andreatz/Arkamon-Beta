import type { LocalMapDefinition } from '@/data/localMaps/types'

/**
 * Posizioni dei pallini spostate a mano dalla regia (11 dicembre 2026, richiesta dell'utente): funzioni pure.
 * Lo stato che le conserva in questo browser è in `nodePositionStore.ts`.
 * Coordinate in percentuale della pittura, come in `src/data/localMaps`.
 */
export interface NodePosition { x: number; y: number }
export type NodePositions = Record<string, Record<string, NodePosition>>

/** Tre decimali come le reti del gioco, sempre dentro la pittura. */
export const roundPercent = (value: number) => Math.round(Math.min(100, Math.max(0, value)) * 1000) / 1000

export function normalizeNodePositions(value: unknown): NodePositions {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  const out: NodePositions = {}
  for (const [mapId, nodes] of Object.entries(source)) {
    if (!nodes || typeof nodes !== 'object' || Array.isArray(nodes)) continue
    for (const [nodeId, position] of Object.entries(nodes as Record<string, unknown>)) {
      const record = position && typeof position === 'object' ? position as Record<string, unknown> : null
      if (!record || typeof record.x !== 'number' || typeof record.y !== 'number' || !Number.isFinite(record.x) || !Number.isFinite(record.y)) continue
      ;(out[mapId] ??= {})[nodeId] = { x: roundPercent(record.x), y: roundPercent(record.y) }
    }
  }
  return out
}

/** Una posizione conta come spostata se differisce da quella del gioco (dopo l'incorporazione non cambia più nulla). */
const moved = (node: NodePosition, position: NodePosition | undefined): position is NodePosition =>
  !!position && (Math.abs(node.x - position.x) > 0.0005 || Math.abs(node.y - position.y) > 0.0005)

/**
 * La mappa con i pallini spostati: le strade che toccano un pallino spostato diventano dritte
 * (le curve del gioco seguivano la posizione di prima). Senza spostamenti restituisce la stessa mappa.
 */
export function applyNodePositions(map: LocalMapDefinition, overrides: Record<string, NodePosition> | undefined): LocalMapDefinition {
  if (!overrides) return map
  const changed = new Set(map.nodes.filter((node) => moved(node, overrides[node.id])).map((node) => node.id))
  if (!changed.size) return map
  return {
    ...map,
    nodes: map.nodes.map((node) => changed.has(node.id) ? { ...node, ...overrides[node.id] } : node),
    roads: map.roads.map((road) => changed.has(road.from) || changed.has(road.to) ? { ...road, points: [] } : road),
  }
}

/** Contenuto del file da consegnare: solo i pallini davvero spostati, con il loro numero per leggerlo a occhio. */
export function exportNodePositions(positions: NodePositions, mapOf: (mapId: string) => LocalMapDefinition | undefined) {
  const maps: Record<string, Record<string, NodePosition & { label?: string }>> = {}
  for (const [mapId, nodes] of Object.entries(positions)) {
    const map = mapOf(mapId)
    for (const [nodeId, position] of Object.entries(nodes)) {
      const node = map?.nodes.find((candidate) => candidate.id === nodeId)
      if (!node || !moved(node, position)) continue
      ;(maps[mapId] ??= {})[nodeId] = { ...position, ...(node.label ? { label: node.label } : {}) }
    }
  }
  return { format: 'arkamon-node-positions', version: 1, exportedAt: new Date().toISOString(), maps }
}

export function countMovedNodes(positions: NodePositions, mapOf: (mapId: string) => LocalMapDefinition | undefined, mapId?: string): number {
  const exported = exportNodePositions(positions, mapOf).maps
  return Object.entries(exported).filter(([id]) => !mapId || id === mapId).reduce((sum, [, nodes]) => sum + Object.keys(nodes).length, 0)
}
