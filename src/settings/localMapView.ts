import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { isUiStudioPreview, uiPreviewCampaignStorage } from '@/ui-studio/previewMode'

/**
 * Vista della mappa locale (4 dicembre 2026): pannello della squadra ridotto a icona. È una preferenza
 * dello schermo, non della partita: resta fuori dai salvataggi e si carica con la scena (non all'avvio).
 */
interface LocalMapViewStore {
  squadCollapsed: boolean
  setSquadCollapsed: (collapsed: boolean) => void
}

export const useLocalMapView = create<LocalMapViewStore>()(persist((set) => ({
  squadCollapsed: false,
  setSquadCollapsed: (squadCollapsed) => set({ squadCollapsed }),
}), {
  name: 'arkamon-local-map-view-v1', version: 1,
  storage: createJSONStorage(() => isUiStudioPreview() ? uiPreviewCampaignStorage : localStorage),
  partialize: ({ squadCollapsed }) => ({ squadCollapsed }),
  merge: (saved, current) => ({ ...current, squadCollapsed: (saved as { squadCollapsed?: unknown } | undefined)?.squadCollapsed === true }),
}))
