import type { NavigazioneScena } from '@/types'
import type { GameState } from '../gameStore'

/**
 * Annulla l'ultimo movimento (5 dicembre 2026, richiesta dell'utente). Vale per i passi sulla mappa locale e
 * principale, le uscite dei luoghi, i passaggi verso i luoghi nascosti e il teletrasporto, nello stesso turno:
 * il giocatore torna dove era e riprende il movimento. Si annulla solo finché, dopo il movimento, non è
 * cambiato niente: un evento all'arrivo, un'interazione, una battaglia, un acquisto o il passaggio del turno
 * cambiano uno dei campi qui sotto e rendono l'annullamento non più disponibile.
 * Gli annullamenti non si salvano: dopo un ricaricamento non sono disponibili.
 */
const KEYS = ['posizione1', 'posizione2', 'posizioniLocali1', 'posizioniLocali2', 'turnoOverworld', 'giocatoreAttivo',
  'giocatore1', 'giocatore2', 'interactionProgress', 'battaglia', 'league', 'challengeContext'] as const
type Fields = Pick<GameState, typeof KEYS[number]>

export interface MoveUndoEntry { playerId: 1 | 2; before: Fields; after: Fields; scene: NavigazioneScena }

const pick = (state: GameState): Fields => Object.fromEntries(KEYS.map((key) => [key, state[key]])) as unknown as Fields
const same = (state: Fields, fields: Fields) => KEYS.every((key) => state[key] === fields[key])

/**
 * Pila degli annullamenti dopo un movimento riuscito, da `before` (stato prima del movimento) a `after`.
 * Un movimento composto (passaggio verso un luogo nascosto) registra più volte lo stesso `before`: resta una voce.
 */
export function recordMove(stack: readonly MoveUndoEntry[], before: GameState, after: GameState, playerId: 1 | 2): MoveUndoEntry[] {
  const entry: MoveUndoEntry = { playerId, before: pick(before), after: pick(after), scene: before.scenaCorrente }
  const top = stack[stack.length - 1]
  if (top && same(top.before, entry.before)) return [...stack.slice(0, -1), { ...entry, scene: top.scene }]
  return top && same(entry.before, top.after) ? [...stack, entry].slice(-4) : [entry]
}

/** L'ultimo movimento si può annullare: nulla è cambiato da allora. */
export function undoableMove(state: GameState): MoveUndoEntry | null {
  const top = state.movimentiAnnullabili[state.movimentiAnnullabili.length - 1]
  return top && !state.battaglia && same(pick(state), top.after) ? top : null
}
