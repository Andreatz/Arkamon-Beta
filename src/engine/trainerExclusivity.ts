import { getAllenatore } from '@/data'
import type { StatoGiocatore } from '@/types'

/**
 * Allenatori normali esclusivi (5 dicembre 2026, richiesta dell'utente): chi batte per primo un allenatore normale
 * (tipo «NPC» del Database) lo toglie anche all'altro giocatore; finché nessuno l'ha battuto, entrambi possono
 * riprovare. Capipalestra, rivale e Superquattro restano di ciascun giocatore; dal 6 dicembre 2026 i capi del Team Towers no.
 */
export function isExclusiveTrainer(trainerId: number): boolean {
  const trainer = getAllenatore(trainerId)
  // 6 dicembre 2026 (richiesta dell'utente): anche i capi del Team Towers, Luca e Matteo (tipo «PVP» del Database),
  // sono esclusivi: a Milano li batte uno solo dei due giocatori. Nel Nascondiglio erano già condivisi.
  return trainer?.tipo === 'NPC' || (trainer?.tipo === 'PVP' && TEAM_TOWERS_BOSSES.has(trainer.nome))
}

/** Capi del Team Towers (CLAUDE.md, 24 novembre 2026). */
const TEAM_TOWERS_BOSSES = new Set(['Luca', 'Matteo'])

/** L'allenatore normale è già stato battuto dall'altro giocatore. */
export function takenByOtherPlayer(trainerId: number, other: Pick<StatoGiocatore, 'allenatoriSconfitti'>): boolean {
  return isExclusiveTrainer(trainerId) && other.allenatoriSconfitti.has(trainerId)
}
