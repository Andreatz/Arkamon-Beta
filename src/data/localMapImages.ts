import type { LocalMapDefinition } from './localMaps/types'

/**
 * Pitture alternative delle mappe locali (10 dicembre 2026, pitture 8K dell'utente). Reggio Calabria ha due versioni:
 * prima del terremoto e dopo. Chi ha vissuto la scossa (evento all'arrivo `doc-reggiocalabria-terremoto`, per giocatore)
 * vede la città danneggiata.
 */
export const LOCAL_MAP_IMAGE_VARIANTS: Readonly<Record<string, { image: string; afterInteraction: string }>> = {
  ReggioCalabria: { image: '/maps/Reggio_Calabria_terremoto.webp', afterInteraction: 'doc-reggiocalabria-terremoto' },
}

/** Pittura da mostrare: la variante, se la sua interazione è completata per chi guarda, altrimenti quella della rete. */
export function localMapImage(map: Pick<LocalMapDefinition, 'id' | 'image'>, completed: (interactionId: string) => boolean): string {
  const variant = LOCAL_MAP_IMAGE_VARIANTS[map.id]
  return variant && completed(variant.afterInteraction) ? variant.image : map.image
}
