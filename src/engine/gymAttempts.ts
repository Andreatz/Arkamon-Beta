import { getAllenatore } from '@/data'
import type { StatoGiocatore } from '@/types'

/**
 * Tentativi per la medaglia (6 dicembre 2026, richiesta dell'utente): ogni giocatore può sfidare un capopalestra
 * al massimo due volte. Dopo due sconfitte la palestra resta chiusa per lui; la God Mode può azzerare il conteggio.
 */
export const GYM_ATTEMPTS = 2

type GymPlayer = Pick<StatoGiocatore, 'allenatoriSconfitti' | 'sconfittePalestra'>

const isGym = (trainerId: number) => getAllenatore(trainerId)?.tipo === 'Capopalestra'

/** Sconfitte del giocatore contro questo capopalestra. */
export function gymLosses(player: GymPlayer, trainerId: number): number {
  return player.sconfittePalestra?.[trainerId] ?? 0
}

/** Il giocatore ha già perso due volte e non ha la medaglia: la palestra non si sfida più. */
export function gymAttemptsExhausted(player: GymPlayer, trainerId: number): boolean {
  return isGym(trainerId) && !player.allenatoriSconfitti.has(trainerId) && gymLosses(player, trainerId) >= GYM_ATTEMPTS
}

/** Registra una sconfitta contro un capopalestra; per gli altri allenatori non cambia nulla. */
export function recordGymLoss<T extends GymPlayer>(player: T, trainerId: number): T {
  if (!isGym(trainerId) || player.allenatoriSconfitti.has(trainerId)) return player
  return { ...player, sconfittePalestra: { ...player.sconfittePalestra, [trainerId]: gymLosses(player, trainerId) + 1 } }
}

/**
 * Palestra completata (8 dicembre 2026, richiesta dell'utente): vinta, oppure persa due volte. Le strade che aspettano una
 * palestra si aprono in entrambi i casi, così chi ha esaurito i tentativi non resta bloccato.
 */
export function gymCompleted(player: GymPlayer, trainerId: number): boolean {
  return player.allenatoriSconfitti.has(trainerId) || gymLosses(player, trainerId) >= GYM_ATTEMPTS
}

/** Allenatori battuti più le palestre perse due volte: le condizioni «palestra» delle strade bloccate. */
export function completedTrainerIds(player: GymPlayer): ReadonlySet<number> {
  const exhausted = Object.entries(player.sconfittePalestra ?? {}).filter(([, losses]) => losses >= GYM_ATTEMPTS).map(([id]) => Number(id))
  if (!exhausted.length) return player.allenatoriSconfitti
  return new Set([...player.allenatoriSconfitti, ...exhausted])
}

export const GYM_EXHAUSTED_MESSAGE = 'Hai già usato i due tentativi per la medaglia di questa palestra.'
