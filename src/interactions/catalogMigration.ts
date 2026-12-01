import { DATABASE_TRAINERS_VERSION, GAME_DATA_VERSION, LOCATION_RENAME_VERSION, PAINTING_REALIGN_VERSION, migrateLegacyInteraction } from '@/data/trainerMigration'
import { realignPaintedMap, renameLegacyLocalMap } from '@/data/locationRename'
import type { InteractionDefinition } from './types'

/** Cataloghi salvati o esportati prima del Database: allenatori storici convertiti una sola volta. */
export function migrateCatalogPayload(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  const record = value as { dataVersion?: unknown; interactions?: unknown }
  if (record.dataVersion === GAME_DATA_VERSION || !Array.isArray(record.interactions)) return value
  const version = typeof record.dataVersion === 'number' ? record.dataVersion : 0
  const interactions = record.interactions.map((entry) => {
    const candidate = entry as InteractionDefinition
    if (!candidate || typeof candidate !== 'object' || !candidate.action || !candidate.requirements || !Array.isArray(candidate.requirements.gymIds)) return entry
    const trainers = version < DATABASE_TRAINERS_VERSION ? migrateLegacyInteraction(candidate) : candidate
    // Le interazioni stanno sui pallini delle pitture: seguono la mappa locale rinominata.
    const renamed = version < LOCATION_RENAME_VERSION && typeof trainers.mapId === 'string' ? { ...trainers, mapId: renameLegacyLocalMap(trainers.mapId) } : trainers
    // 1° dicembre 2026: le interazioni restano sui pallini della loro pittura, che cambia percorso.
    return version < PAINTING_REALIGN_VERSION && typeof renamed.mapId === 'string' ? { ...renamed, mapId: realignPaintedMap(renamed.mapId) } : renamed
  })
  const blocks = (record as { roadBlocks?: unknown }).roadBlocks
  const roadBlocks = version < PAINTING_REALIGN_VERSION && Array.isArray(blocks)
    ? blocks.map((block) => block && typeof block === 'object' && typeof (block as { mapId?: unknown }).mapId === 'string'
      ? { ...block, mapId: realignPaintedMap((block as { mapId: string }).mapId) } : block)
    : blocks
  return { ...record, dataVersion: GAME_DATA_VERSION, interactions, ...(roadBlocks !== undefined ? { roadBlocks } : {}) }
}
