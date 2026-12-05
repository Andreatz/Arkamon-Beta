import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isUiStudioPreview, uiPreviewCampaignStorage } from '@/ui-studio/previewMode'

/**
 * Pannelli delle mappe ridotti a icona. È una preferenza dello schermo, non della partita: resta fuori dai
 * salvataggi e si carica con le scene (non all'avvio).
 * - 4 dicembre 2026: pannello della squadra della mappa locale.
 * - 5 dicembre 2026 (richiesta dell'utente): anche cartiglio del luogo, fascia del turno, giocatori e scheda del
 *   pallino della mappa locale; barra in alto, testa a testa, legenda e obiettivo della mappa principale.
 */
export const MAP_PANELS = ['local-place', 'local-turn', 'local-players', 'local-card', 'world-hud', 'world-race', 'world-legend', 'world-objective'] as const
export type MapPanelId = typeof MAP_PANELS[number]

interface LocalMapViewStore {
  squadCollapsed: boolean
  setSquadCollapsed: (collapsed: boolean) => void
  collapsed: Partial<Record<MapPanelId, true>>
  setCollapsed: (panel: MapPanelId, collapsed: boolean) => void
}

export const useLocalMapView = create<LocalMapViewStore>()(persist((set) => ({
  squadCollapsed: false,
  setSquadCollapsed: (squadCollapsed) => set({ squadCollapsed }),
  collapsed: {},
  setCollapsed: (panel, value) => set((state) => {
    const collapsed = { ...state.collapsed }
    if (value) collapsed[panel] = true
    else delete collapsed[panel]
    return { collapsed }
  }),
}), {
  name: 'arkamon-local-map-view-v1', version: 1,
  storage: createJSONStorage(() => isUiStudioPreview() ? uiPreviewCampaignStorage : localStorage),
  partialize: ({ squadCollapsed, collapsed }) => ({ squadCollapsed, collapsed }),
  merge: (saved, current) => {
    const value = saved as { squadCollapsed?: unknown; collapsed?: Record<string, unknown> } | undefined
    const collapsed = Object.fromEntries(MAP_PANELS.filter((panel) => value?.collapsed?.[panel] === true).map((panel) => [panel, true]))
    return { ...current, squadCollapsed: value?.squadCollapsed === true, collapsed }
  },
}))

/** Stato e comando di un pannello. */
export function usePanelCollapse(panel: MapPanelId): [boolean, (collapsed: boolean) => void] {
  const collapsed = useLocalMapView((state) => state.collapsed[panel] === true)
  const setCollapsed = useLocalMapView((state) => state.setCollapsed)
  return [collapsed, (value: boolean) => setCollapsed(panel, value)]
}
