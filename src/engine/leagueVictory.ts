import { ALLENATORI } from '@/data'
import type { AllenatoreDef, StatoGiocatore } from '@/types'

/**
 * Lega come mappa normale (9 dicembre 2026, richiesta dell'utente). I Superquattro sono allenatori sui pallini delle
 * Sale della Lega (`Lega_2`): ognuno si sfida solo dopo aver battuto il precedente, e chi batte i suoi quattro vince la
 * Lega. Il Rivale (Campione) è facoltativo.
 *
 * Come nella Lega di prima (`leagueFromDatabase`), i Superquattro del Database si accoppiano in ordine di id
 * (332–333, 334–335, …): il primo di ogni coppia è del giocatore 1, il secondo del giocatore 2.
 */
export function leagueTrainerIds(playerId: 1 | 2, trainers: readonly AllenatoreDef[] = ALLENATORI): number[] {
  const members = trainers.filter((trainer) => trainer.luogo === 'Lega' && trainer.tipo === 'Superquattro').map((trainer) => trainer.id).sort((a, b) => a - b)
  return members.filter((_, index) => index % 2 === playerId - 1)
}

/** Il giocatore ha battuto tutti i suoi Superquattro. */
export function hasWonLeague(player: Pick<StatoGiocatore, 'allenatoriSconfitti'>, playerId: 1 | 2, trainers: readonly AllenatoreDef[] = ALLENATORI): boolean {
  const ids = leagueTrainerIds(playerId, trainers)
  return ids.length > 0 && ids.every((id) => player.allenatoriSconfitti.has(id))
}
