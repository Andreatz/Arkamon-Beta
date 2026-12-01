/**
 * Teletrasporto (1° dicembre 2026): con l'Abbonamento a Vita sugli Spostamenti, premio della Lega dopo il
 * Nascondiglio del Team Towers, un giocatore va dalla mappa principale in una città o in un percorso già
 * visitato, al costo di un movimento. Logica pura: lo store applica il movimento.
 */
import { MAIN_MAP_COORDS } from '@/data/mainMapCoords'
import { OPENING_TOWN_ID } from '@/data/openingTown'
import { isHiddenLocation } from '@/data/secretLocation'
import type { PosizioneAvatar, PosizioniMappeLocali, StatoGiocatore } from '@/types'

export const TELEPORT_ITEM_ID = 'abbonamento-spostamenti' as const

/** Luoghi già visitati: quelli di cui il giocatore ha aperto la mappa almeno una volta. */
export function teleportDestinations(player: Pick<StatoGiocatore, 'inventario'>, world: PosizioneAvatar, visited: PosizioniMappeLocali): string[] {
  if ((player.inventario[TELEPORT_ITEM_ID] ?? 0) <= 0 || world.mappaId !== 'mappa-principale') return []
  return Object.keys(visited).filter((place) => place !== world.luogo && place !== OPENING_TOWN_ID
    && !isHiddenLocation(place) && MAIN_MAP_COORDS[place] !== undefined)
}

export function canTeleport(player: Pick<StatoGiocatore, 'inventario'>, world: PosizioneAvatar, visited: PosizioniMappeLocali, destination: string): boolean {
  return teleportDestinations(player, world, visited).includes(destination)
}
