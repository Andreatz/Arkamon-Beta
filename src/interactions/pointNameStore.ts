import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isUiStudioPreview, uiPreviewCampaignStorage } from '@/ui-studio/previewMode'
import { MAX_POINT_NAME_LENGTH } from '@/components/map/pointNames'
import { MAIN_MAP_COORDS } from '@/data/mainMapCoords'
import { realignPaintedMap } from '@/data/locationRename'

/**
 * Nomi visibili e uscite dei pallini scelti dalla regia (29 novembre 2026). Le chiavi sono
 * `mappa:pallino`. Un'uscita vuota ('') toglie quella del gioco. Restano in questo browser:
 * non fanno parte del pacchetto della campagna.
 */
export interface PointNameState {
  names: Record<string, string>
  exits: Record<string, string>
  setPointName: (mapId: string, nodeId: string, name: string) => void
  setPointExit: (mapId: string, nodeId: string, destination: string | null) => void
}

/** Chiavi `mappa:pallino` dei nomi e delle uscite spostate con la loro pittura. */
export function realignPointNames(saved: unknown): unknown {
  if (!saved || typeof saved !== 'object') return saved
  const record = saved as Record<string, unknown>
  const move = (entries: unknown) => entries && typeof entries === 'object' && !Array.isArray(entries)
    ? Object.fromEntries(Object.entries(entries).map(([key, value]) => {
      const at = key.indexOf(':')
      return [at > 0 ? `${realignPaintedMap(key.slice(0, at))}${key.slice(at)}` : key, value]
    }))
    : entries
  return { ...record, names: move(record.names), exits: move(record.exits) }
}

export const pointKey = (mapId: string, nodeId: string) => `${mapId}:${nodeId}`

export function normalizePointNames(value: unknown): Pick<PointNameState, 'names' | 'exits'> {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const names: Record<string, string> = {}
  const exits: Record<string, string> = {}
  const source = (entry: unknown) => (entry && typeof entry === 'object' && !Array.isArray(entry) ? entry as Record<string, unknown> : {})
  for (const [key, name] of Object.entries(source(record.names))) {
    if (key.includes(':') && typeof name === 'string' && name.trim()) names[key] = name.trim().slice(0, MAX_POINT_NAME_LENGTH)
  }
  for (const [key, exit] of Object.entries(source(record.exits))) {
    if (key.includes(':') && typeof exit === 'string' && (exit === '' || exit in MAIN_MAP_COORDS)) exits[key] = exit
  }
  return { names, exits }
}

export const usePointNameStore = create<PointNameState>()(persist((set, get) => ({
  names: {},
  exits: {},
  setPointName: (mapId, nodeId, name) => {
    const names = { ...get().names }
    const value = name.trim().slice(0, MAX_POINT_NAME_LENGTH)
    if (value) names[pointKey(mapId, nodeId)] = value
    else delete names[pointKey(mapId, nodeId)]
    set({ names })
  },
  setPointExit: (mapId, nodeId, destination) => {
    const exits = { ...get().exits }
    if (destination === null) delete exits[pointKey(mapId, nodeId)]
    else if (destination === '' || destination in MAIN_MAP_COORDS) exits[pointKey(mapId, nodeId)] = destination
    set({ exits })
  },
}), {
  // Versione 2 (1° dicembre 2026): i nomi seguono le pitture dei Percorsi 13–15 riallineate.
  name: 'arkamon-point-names-v1', version: 2,
  migrate: (saved, version) => version < 2 ? realignPointNames(saved) : saved,
  storage: createJSONStorage(() => isUiStudioPreview() ? uiPreviewCampaignStorage : localStorage),
  partialize: ({ names, exits }) => ({ names, exits }),
  merge: (saved, current) => ({ ...current, ...normalizePointNames(saved) }),
}))

/** Nomi e uscite di una mappa, per identificatore del pallino, con le uscite del gioco. */
export function mapPointOverrides(state: Pick<PointNameState, 'names' | 'exits'>, mapId: string, builtIn: Record<string, string>) {
  const prefix = `${mapId}:`
  const names: Record<string, string> = {}
  const exits: Record<string, string> = { ...builtIn }
  for (const [key, name] of Object.entries(state.names)) if (key.startsWith(prefix)) names[key.slice(prefix.length)] = name
  for (const [key, exit] of Object.entries(state.exits)) {
    if (!key.startsWith(prefix)) continue
    const nodeId = key.slice(prefix.length)
    if (exit) exits[nodeId] = exit
    else delete exits[nodeId]
  }
  return { names, exits }
}
