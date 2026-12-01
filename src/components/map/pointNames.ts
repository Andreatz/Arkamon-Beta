import type { LocalMapDefinition, LocalMapPoint } from '@/data/localMaps/types'
import { isRouteLocation } from '@/data/routeLocation'
import { placeLabel } from '@/utils/placeLabel'
import { LOCAL_NODE_KIND_LABELS, type LocalNodeKind } from './localNodeKinds'

/**
 * Nomi visibili dei pallini (29 novembre 2026). I numeri «Punto N» restano interni (editor,
 * dati, test): il giocatore legge cosa c'è sul pallino. Ordine di precedenza:
 * nome scelto dalla regia → titolo dell'interazione → uscita → luoghi dell'apertura →
 * tipo del pallino → ingresso → sentiero o strada.
 */
export interface PointNameContext {
  map: LocalMapDefinition
  /** Nome scelto dall'editor Admin, per pallino. */
  overrides?: Readonly<Record<string, string>>
  /** Titolo della prima interazione attiva, per pallino. */
  interactionTitles?: Readonly<Record<string, string>>
  /** Destinazione delle uscite (identificatore del luogo), per pallino. */
  exits?: Readonly<Record<string, string>>
  /** Nomi fissi dati dalla scena (case e laboratorio dell'apertura). */
  special?: Readonly<Record<string, string>>
  kinds?: Readonly<Record<string, LocalNodeKind>>
}

export const MAX_POINT_NAME_LENGTH = 40

export function exitName(destination: string): string {
  return `Uscita verso ${placeLabel(destination)}`
}

export function genericPointName(map: LocalMapDefinition): string {
  return isRouteLocation(map.id) ? 'Sentiero' : 'Strada'
}

export function pointName(context: PointNameContext, nodeId: string): string {
  const override = context.overrides?.[nodeId]?.trim()
  if (override) return override
  const title = context.interactionTitles?.[nodeId]?.trim()
  if (title) return title
  const exit = context.exits?.[nodeId]
  if (exit) return exitName(exit)
  const special = context.special?.[nodeId]
  if (special) return special
  const kind = context.kinds?.[nodeId]
  if (kind) return LOCAL_NODE_KIND_LABELS[kind]
  if (nodeId === context.map.startNode) return 'Ingresso'
  return genericPointName(context.map)
}

export function pointNames(context: PointNameContext): Record<string, string> {
  return Object.fromEntries(context.map.nodes.map((node) => [node.id, pointName(context, node.id)]))
}

export interface CompassDirection {
  arrow: string
  /** «a nord», «a sud-est»… */
  word: string
}

const DIRECTIONS: CompassDirection[] = [
  { arrow: '→', word: 'a est' }, { arrow: '↘', word: 'a sud-est' }, { arrow: '↓', word: 'a sud' }, { arrow: '↙', word: 'a sud-ovest' },
  { arrow: '←', word: 'a ovest' }, { arrow: '↖', word: 'a nord-ovest' }, { arrow: '↑', word: 'a nord' }, { arrow: '↗', word: 'a nord-est' },
]

/** Direzione sulla pittura (y verso il basso), in otto spicchi. */
export function compassDirection(from: LocalMapPoint, to: LocalMapPoint): CompassDirection {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const sector = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8
  return DIRECTIONS[sector]
}

/** Lato della pittura verso cui guarda un'uscita: la freccia punta fuori dalla mappa. */
export function exitDirection(point: LocalMapPoint): CompassDirection {
  const distances = [
    { side: 0, value: 100 - point.x }, { side: 2, value: 100 - point.y },
    { side: 4, value: point.x }, { side: 6, value: point.y },
  ].sort((a, b) => a.value - b.value)
  return DIRECTIONS[distances[0].side]
}
