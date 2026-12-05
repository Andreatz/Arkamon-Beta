import { getAllenatore } from '@/data'
import type { StatoGiocatore } from '@/types'

/**
 * Allenatori normali esclusivi (5 dicembre 2026, richiesta dell'utente): chi batte per primo un allenatore normale
 * (tipo «NPC» del Database) lo toglie anche all'altro giocatore; finché nessuno l'ha battuto, entrambi possono
 * riprovare. Capipalestra, rivale e Superquattro restano di ciascun giocatore.
 */
export function isExclusiveTrainer(trainerId: number): boolean {
  return getAllenatore(trainerId)?.tipo === 'NPC'
}

/** L'allenatore normale è già stato battuto dall'altro giocatore. */
export function takenByOtherPlayer(trainerId: number, other: Pick<StatoGiocatore, 'allenatoriSconfitti'>): boolean {
  return isExclusiveTrainer(trainerId) && other.allenatoriSconfitti.has(trainerId)
}
