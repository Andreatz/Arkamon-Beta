import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isUiStudioPreview, uiPreviewCampaignStorage } from '@/ui-studio/previewMode'
import { normalizeNodePositions, roundPercent, type NodePosition, type NodePositions } from './nodePositions'

export * from './nodePositions'

/**
 * Posizioni dei pallini spostate a mano dalla regia (11 dicembre 2026, richiesta dell'utente).
 *
 * Con l'Admin acceso, «Sposta pallini» sulla mappa locale permette di trascinare i pallini sulla pittura.
 * Le posizioni restano in questo browser e si vedono subito in partita; «Esporta posizioni» scarica un file
 * JSON da consegnare a Claude, che le scrive nelle reti del gioco (`scripts/maps/road-snap/apply_positions.py`).
 * Coordinate in percentuale della pittura, come in `src/data/localMaps`.
 */

export interface NodePositionState {
  positions: NodePositions
  editing: boolean
  setEditing: (editing: boolean) => void
  setPosition: (mapId: string, nodeId: string, position: NodePosition) => void
  resetNode: (mapId: string, nodeId: string) => void
  resetMap: (mapId: string) => void
  importPositions: (positions: NodePositions) => void
}

export const useNodePositionStore = create<NodePositionState>()(persist((set, get) => ({
  positions: {},
  editing: false,
  setEditing: (editing) => set({ editing }),
  setPosition: (mapId, nodeId, position) => set({ positions: { ...get().positions,
    [mapId]: { ...get().positions[mapId], [nodeId]: { x: roundPercent(position.x), y: roundPercent(position.y) } } } }),
  resetNode: (mapId, nodeId) => {
    const nodes = { ...get().positions[mapId] }
    delete nodes[nodeId]
    const positions = { ...get().positions, [mapId]: nodes }
    if (!Object.keys(nodes).length) delete positions[mapId]
    set({ positions })
  },
  resetMap: (mapId) => {
    const positions = { ...get().positions }
    delete positions[mapId]
    set({ positions })
  },
  importPositions: (incoming) => {
    const positions = { ...get().positions }
    for (const [mapId, nodes] of Object.entries(normalizeNodePositions(incoming))) positions[mapId] = { ...positions[mapId], ...nodes }
    set({ positions })
  },
}), {
  name: 'arkamon-node-positions-v1', version: 1,
  storage: createJSONStorage(() => isUiStudioPreview() ? uiPreviewCampaignStorage : localStorage),
  partialize: ({ positions }) => ({ positions }),
  merge: (saved, current) => ({ ...current, positions: normalizeNodePositions((saved as { positions?: unknown } | null)?.positions) }),
}))

