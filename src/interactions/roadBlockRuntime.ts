import type { LeagueState } from '@/league/leagueModel'
import type { RoadBlockContext } from '@/engine/roadBlocks'
import type { StatoGiocatore } from '@/types'
import { completedTrainerIds } from '@/engine/gymAttempts'
import { hasWonLeague } from '@/engine/leagueVictory'
import { isInteractionComplete } from './runtime'
import type { InteractionProgress } from './types'

export interface RoadBlockState {
  giocatore1: Pick<StatoGiocatore, 'allenatoriSconfitti' | 'sconfittePalestra'>
  giocatore2: Pick<StatoGiocatore, 'allenatoriSconfitti' | 'sconfittePalestra'>
  interactionProgress: InteractionProgress
  league: Pick<LeagueState, 'players' | 'winner'>
}

/** Le condizioni di riapertura riguardano sempre il giocatore che si muove. */
export function roadBlockContextFor(state: RoadBlockState, playerId: 1 | 2): RoadBlockContext {
  return {
    // 8 dicembre 2026: una palestra persa due volte conta come completata, come quella vinta.
    gymIds: completedTrainerIds(state[playerId === 1 ? 'giocatore1' : 'giocatore2']),
    // 9 dicembre 2026: la Lega si vince battendo i propri quattro Superquattro nelle Sale della Lega.
    leagueWon: state.league.players[playerId].status === 'completed' || state.league.winner?.playerId === playerId
      || hasWonLeague(state[playerId === 1 ? 'giocatore1' : 'giocatore2'], playerId),
    isCompleted: (id) => isInteractionComplete(state.interactionProgress, { id, scope: 'player' }, playerId),
  }
}
