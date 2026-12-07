import { getAllenatore } from '@/data'
import type { StatoGiocatore } from '@/types'

/**
 * Allenatori normali esclusivi (5 dicembre 2026, richiesta dell'utente): chi batte per primo un allenatore normale
 * (tipo «NPC» del Database) lo toglie anche all'altro giocatore; finché nessuno l'ha battuto, entrambi possono
 * riprovare. Capipalestra, rivale e Superquattro restano di ciascun giocatore; dal 6 dicembre 2026 i capi del Team Towers no.
 */
export function isExclusiveTrainer(trainerId: number): boolean {
  const trainer = getAllenatore(trainerId)
  if (!trainer) return false
  // 7 dicembre 2026 (richiesta dell'utente): sono esclusivi tutti gli allenatori tranne capipalestra, Superquattro
  // e il Rivale (Percorso 15 e Lega). Ettore, Marco Cugia, Luchino, Edo, Mhanz, Carmine, i capi e i luogotenenti
  // del Team Towers: chi li batte per primo li toglie all'altro giocatore.
  if (trainer.tipo === 'Capopalestra' || trainer.tipo === 'Superquattro') return false
  return !(trainer.rivale && trainer.nome === 'Rivale')
}

/** L'allenatore normale è già stato battuto dall'altro giocatore. */
export function takenByOtherPlayer(trainerId: number, other: Pick<StatoGiocatore, 'allenatoriSconfitti'>): boolean {
  return isExclusiveTrainer(trainerId) && other.allenatoriSconfitti.has(trainerId)
}
