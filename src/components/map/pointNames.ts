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
  // I luoghi fissi (case e laboratorio di Pordenone) tengono il loro nome anche quando ospitano un'interazione (rito di fusione).
  const special = context.special?.[nodeId]
  if (special) return special
  const title = context.interactionTitles?.[nodeId]?.trim()
  if (title) return title
  const exit = context.exits?.[nodeId]
  if (exit) return exitName(exit)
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

export type ExitLabelSide = 'est' | 'ovest' | 'nord' | 'sud'
export interface ExitLabelPlacement {
  /** Come `data-side` del cartiglio: «ovest» a destra del pallino, «est» a sinistra, «nord» sotto, «sud» sopra. */
  side: ExitLabelSide
  /** Sotto o sopra un'uscita laterale il cartiglio parte dal pallino e va verso l'interno della mappa. */
  align: 'center' | 'start' | 'end'
}

/**
 * Posizione del cartiglio di un'uscita (7 dicembre 2026, Percorso 9: il pallino vicino copriva «Palermo»). Il cartiglio
 * sta dalla parte interna della mappa; se lì c'è un altro pallino, scende sotto o sale sopra il pallino d'uscita.
 * Misure stimate in percentuale della pittura: il cartiglio è alto circa 1,4 cqw, ogni carattere largo circa 0,5 cqw,
 * il pallino misura 3,4 × 2,4 cqw; le pitture sono larghe circa 5/3 dell'altezza.
 */
export function exitLabelPlacement(point: LocalMapPoint, others: readonly LocalMapPoint[], label: string, aspect = 5 / 3): ExitLabelPlacement {
  const base = exitDirection(point).word.replace('a ', '') as ExitLabelSide
  const width = (label.length + 3) * 0.5
  const height = 1.4 * aspect
  const nodeX = 1.7, nodeY = 1.2 * aspect
  const lateral = base === 'est' || base === 'ovest'
  const align: ExitLabelPlacement['align'] = base === 'ovest' ? 'start' : base === 'est' ? 'end' : 'center'
  const span = (a: ExitLabelPlacement['align']) => a === 'start' ? [point.x - nodeX, point.x - nodeX + width] : a === 'end' ? [point.x + nodeX - width, point.x + nodeX] : [point.x - width / 2, point.x + width / 2]
  const box = (p: ExitLabelPlacement) => {
    if (p.side === 'ovest') return { left: point.x + 2.2, right: point.x + 2.2 + width, top: point.y - height / 2, bottom: point.y + height / 2 }
    if (p.side === 'est') return { left: point.x - 2.2 - width, right: point.x - 2.2, top: point.y - height / 2, bottom: point.y + height / 2 }
    const [left, right] = span(p.align)
    if (p.side === 'nord') return { left, right, top: point.y + nodeY + 0.3, bottom: point.y + nodeY + 0.3 + height }
    return { left, right, top: point.y - nodeY - 0.3 - height, bottom: point.y - nodeY - 0.3 }
  }
  const free = (p: ExitLabelPlacement) => {
    const b = box(p)
    return !others.some((other) => other !== point && other.x + nodeX > b.left && other.x - nodeX < b.right && other.y + nodeY > b.top && other.y - nodeY < b.bottom)
  }
  const options: ExitLabelPlacement[] = lateral
    // Nella metà bassa della pittura il cartiglio sale prima di scendere: sotto ci sono i pannelli della mappa.
    ? (point.y > 50 ? [{ side: base, align: 'center' }, { side: 'sud', align }, { side: 'nord', align }] : [{ side: base, align: 'center' }, { side: 'nord', align }, { side: 'sud', align }])
    : [{ side: base, align: 'center' }, { side: base === 'nord' ? 'est' : 'ovest', align: 'center' }, { side: base === 'nord' ? 'ovest' : 'est', align: 'center' }]
  return options.find(free) ?? options[0]
}
