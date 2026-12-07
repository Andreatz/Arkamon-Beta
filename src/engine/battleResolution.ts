import { applicaStato, applicaXPDopoKO, esitoSquadre, risolviAttaccanteDopoMossa } from './battleEngine'
import { teamProgressionLimit } from './teamLevelCap'
import type { BattleAttackParticipation, Lato, PokemonIstanza, RisultatoMossa } from '@/types'

export const updateBattleSquad = (squad: PokemonIstanza[], updated: PokemonIstanza) =>
  squad.map((pokemon) => pokemon.istanzaId === updated.istanzaId ? updated : pokemon)

export function trackBattleAttack(participation: BattleAttackParticipation[], side: Lato, attackerId: string, targetId: string): BattleAttackParticipation[] {
  return participation.some((attack) => attack.side === side && attack.attackerId === attackerId && attack.targetId === targetId)
    ? participation : [...participation, { side, attackerId, targetId }]
}

export interface BattleExperienceAward {
  pokemon: PokemonIstanza
  progression: ReturnType<typeof applicaXPDopoKO>
}

/** Ogni partecipante al KO ottiene il premio, anche se ora è in panchina o KO. */
export function awardBattleKO(squad: PokemonIstanza[], participation: BattleAttackParticipation[], side: Lato, before: PokemonIstanza, after: PokemonIstanza, excludeId?: string) {
  const attackers = new Set(participation.filter((attack) => attack.side === side && attack.targetId === before.istanzaId).map((attack) => attack.attackerId))
  const awards: BattleExperienceAward[] = []
  if (!attackers.size) return { squad, awards }
  const updated = squad.map((pokemon) => {
    if (!attackers.has(pokemon.istanzaId) || pokemon.istanzaId === excludeId) return pokemon
    const progression = applicaXPDopoKO(pokemon, before, after, teamProgressionLimit(squad, pokemon.istanzaId), true)
    if (!progression.xpAssegnata) return pokemon
    awards.push({ pokemon, progression })
    return progression.istanza
  })
  return { squad: updated, awards }
}

/** Shared A/B settlement, with target KO and progression strictly before recoil. No randomness. */
/**
 * `progressionB = false`: gli Arkamon controllati dal gioco (allenatori, Capipalestra, Lega,
 * selvatici) non guadagnano EXP né livelli (21 novembre 2026). Solo nelle Sfide la squadra
 * avversaria appartiene ai giocatori e progredisce.
 */
/** `progressionA` (1° dicembre 2026) è falso nelle sfide fra i giocatori: nessuno dei due lati guadagna EXP. */
export function resolveBattleAttack(result: RisultatoMossa, side: Lato, squadA: PokemonIstanza[], squadB: PokemonIstanza[], maxLevelA = 100, maxLevelB = 100, progressionB = true, progressionA = true, participation?: BattleAttackParticipation[]) {
  const opposite = side === 'A' ? 'B' : 'A'
  const nextParticipation = participation && result.attaccante.hp > 0 && result.difensore.hp > 0
    ? trackBattleAttack(participation, side, result.attaccante.istanzaId, result.difensore.istanzaId) : participation
  let defender = { ...result.difensore, hp: Math.max(0, result.difensore.hp - result.dannoFinale) }
  if (result.statoApplicato && defender.hp > 0) defender = applicaStato(defender, result.statoApplicato)
  const defenderAfterImpact = defender
  const attackerProgression = risolviAttaccanteDopoMossa(result, side === 'A' ? maxLevelA : maxLevelB, side === 'A' ? progressionA : progressionB)
  const attacker = attackerProgression.istanza
  // An attacker who takes down the target owns a double KO. Otherwise the
  // surviving target receives the recoil KO reward, once, at its residual HP.
  const defenderContributed = !nextParticipation || nextParticipation.some((attack) => attack.side === opposite
    && attack.attackerId === defender.istanzaId && attack.targetId === attacker.istanzaId)
  const defenderProgression = defender.hp > 0 && attacker.hp <= 0 && defenderContributed && (side === 'B' ? progressionA : progressionB)
    ? applicaXPDopoKO(defender, result.attaccante, attacker, side === 'A' ? maxLevelB : maxLevelA) : undefined
  if (defenderProgression) defender = defenderProgression.istanza
  const winnerSide = result.difensore.hp > 0 && result.difensoreSvenuto ? side
    : attacker.hp <= 0 && defender.hp > 0 ? opposite : undefined
  let nextA = updateBattleSquad(squadA, side === 'A' ? attacker : defender)
  let nextB = updateBattleSquad(squadB, side === 'B' ? attacker : defender)
  let sharedProgression: { side: Lato; awards: BattleExperienceAward[] } | undefined
  if (nextParticipation && winnerSide && (winnerSide === 'A' ? progressionA : progressionB)) {
    const direct = winnerSide === side
    const shared = awardBattleKO(winnerSide === 'A' ? nextA : nextB, nextParticipation, winnerSide,
      direct ? result.difensore : result.attaccante, direct ? defender : attacker, direct ? attacker.istanzaId : defender.istanzaId)
    if (winnerSide === 'A') nextA = shared.squad
    else nextB = shared.squad
    sharedProgression = { side: winnerSide, awards: shared.awards }
  }
  return {
    attacker, defender, defenderAfterImpact, attackerProgression, defenderProgression,
    squadA: nextA, squadB: nextB, winnerSide, sharedProgression, participation: nextParticipation,
    outcome: esitoSquadre(nextA, nextB, result.difensoreSvenuto ? side : undefined),
  }
}

export type BattleAttackResolution = ReturnType<typeof resolveBattleAttack>
