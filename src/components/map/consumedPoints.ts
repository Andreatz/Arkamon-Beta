import { takenByOtherPlayer } from '@/engine/trainerExclusivity'
import { gymAttemptsExhausted } from '@/engine/gymAttempts'
import { isInteractionComplete } from '@/interactions/runtime'
import { interactionTrigger, type InteractionDefinition, type InteractionProgress } from '@/interactions/types'
import type { StatoGiocatore } from '@/types'

/** Come appare un pallino già usato dal giocatore di turno (29 novembre 2026). */
export type ConsumedMark = 'explored' | 'defeated' | 'done'

export const CONSUMED_LABELS: Record<ConsumedMark, string> = {
  explored: 'Già esplorato', defeated: 'Già sconfitto', done: 'Già fatto',
}

function isDone(definition: InteractionDefinition, player: Pick<StatoGiocatore, 'cespugliVisitati' | 'allenatoriSconfitti' | 'sconfittePalestra'>, progress: InteractionProgress, playerId: 1 | 2,
  other?: Pick<StatoGiocatore, 'allenatoriSconfitti'>): boolean {
  if (definition.action.kind === 'bush' && player.cespugliVisitati.has(`${definition.mapId}:${definition.action.bush}`)) return true
  if (definition.action.kind === 'trainer' && player.allenatoriSconfitti.has(definition.action.trainerId)) return true
  // 5 dicembre 2026: un allenatore normale battuto dall'altro giocatore non si sfida più.
  if (definition.action.kind === 'trainer' && other && takenByOtherPlayer(definition.action.trainerId, other)) return true
  // 6 dicembre 2026: dopo due sconfitte la palestra è chiusa per questo giocatore.
  if (definition.action.kind === 'trainer' && gymAttemptsExhausted(player, definition.action.trainerId)) return true
  return isInteractionComplete(progress, definition, playerId)
}

function markFor(definition: InteractionDefinition): ConsumedMark {
  if (definition.action.kind === 'bush' || definition.action.kind === 'encounter') return 'explored'
  if (definition.action.kind === 'trainer') return 'defeated'
  return 'done'
}

/**
 * Un pallino è «già usato» quando tutte le sue interazioni attive da comando sono non ripetibili
 * e concluse per questo giocatore. Un negozio o un dialogo ripetibile lo tengono sempre aperto.
 */
export function consumedPoints(
  definitions: readonly InteractionDefinition[],
  mapId: string,
  player: Pick<StatoGiocatore, 'cespugliVisitati' | 'allenatoriSconfitti' | 'sconfittePalestra'>,
  progress: InteractionProgress,
  playerId: 1 | 2,
  other?: Pick<StatoGiocatore, 'allenatoriSconfitti'>,
): Record<string, ConsumedMark> {
  const byNode = new Map<string, InteractionDefinition[]>()
  for (const definition of definitions) {
    if (!definition.enabled || definition.mapId !== mapId || interactionTrigger(definition) !== 'interact') continue
    byNode.set(definition.nodeId, [...byNode.get(definition.nodeId) ?? [], definition])
  }
  const result: Record<string, ConsumedMark> = {}
  for (const [nodeId, entries] of byNode) {
    if (entries.some((entry) => entry.repeatable || !isDone(entry, player, progress, playerId, other))) continue
    const marks = entries.map(markFor)
    result[nodeId] = marks.includes('defeated') ? 'defeated' : marks.includes('explored') ? 'explored' : 'done'
  }
  return result
}
