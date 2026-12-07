import { describe, expect, it } from 'vitest'
import { calcolaAzioneSuprema, calcolaDanno } from '../battleEngine'
import { awardBattleKO, resolveBattleAttack } from '../battleResolution'
import type { Lato, PokemonIstanza } from '@/types'

const creature = (id: string, level: number, hp: number): PokemonIstanza => ({ istanzaId: id, specieId: 1, nome: id, livello: level, hp, xp: 0 })
function squads(attacker: PokemonIstanza, defender: PokemonIstanza, side: Lato) { return side === 'A' ? [[attacker], [defender]] : [[defender], [attacker]] }

describe('risoluzione comune ai due lati', () => {
  it('assegna l’EXP di un KO anche al compagno che aveva attaccato, una sola volta e senza rianimarlo', () => {
    const first = creature('first', 5, 12), finisher = creature('finisher', 5, 12)
    const reserve = creature('reserve', 5, 12), enemy = creature('enemy', 5, 4)
    const initial = resolveBattleAttack(calcolaDanno(first, enemy, 0, () => 0)!, 'A', [first, finisher, reserve], [enemy], 100, 100, false, true, [])
    expect(initial.defender.hp).toBe(2)
    const team = [creature('first', 5, 0), finisher, reserve]
    const knockout = resolveBattleAttack(calcolaDanno(finisher, initial.defender, 0, () => 0)!, 'A', team, initial.squadB, 100, 100, false, true, initial.participation)
    expect(knockout.squadA.map(({ livello, hp }) => [livello, hp])).toEqual([[6, 0], [6, 13], [5, 12]])
    expect(knockout.sharedProgression?.awards.map(({ pokemon }) => pokemon.istanzaId)).toEqual(['first'])
    expect(awardBattleKO(knockout.squadA, knockout.participation!, 'A', knockout.defender, knockout.defender).awards).toEqual([])
  })

  it('un KO indiretto premia chi aveva attaccato quel bersaglio anche dopo lo scambio', () => {
    const first = creature('first', 5, 12), active = creature('active', 5, 12)
    const enemy = creature('enemy', 5, 4)
    const reward = awardBattleKO([first, active], [{ side: 'A', attackerId: 'first', targetId: 'enemy' }], 'A', enemy, { ...enemy, hp: 0 })
    expect(reward.squad.map(({ livello }) => livello)).toEqual([6, 5])
    expect(reward.awards).toHaveLength(1)
  })
  it.each(['A', 'B'] as const)('risolve doppio KO da Suprema %s con XP prima del costo e vittoria dell’attaccante', (side) => {
    const attacker = creature('attacker', 14, 11)
    const defender = creature('defender', 5, 1)
    const result = calcolaAzioneSuprema(attacker, defender, 0, () => 0)!
    const [a, b] = squads(attacker, defender, side)
    const resolved = resolveBattleAttack(result, side, a, b)
    // Livello 15: gli HP attuali crescono con i massimi (11 → 13) e l'evoluzione è immediata.
    expect(resolved.attackerProgression.istanzaPrimaDelContraccolpo).toMatchObject({ livello: 15, hp: 13, specieId: 2 })
    expect(resolved.attackerProgression.autodanno).toBe(13)
    expect(resolved.attacker).toMatchObject({ livello: 15, hp: 0 })
    expect(resolved.defender.hp).toBe(0)
    expect(resolved.defenderProgression).toBeUndefined()
    expect(resolved.winnerSide).toBe(side)
    expect(resolved.outcome).toBe(side === 'A' ? 'vittoria' : 'sconfitta')
    expect(attacker).toMatchObject({ livello: 14, hp: 11 })
    expect(defender.hp).toBe(1)
  })

  it.each(['A', 'B'] as const)('premia il bersaglio sopravvissuto quando %s cede al contraccolpo', (side) => {
    const attacker = creature('attacker', 10, 1)
    const defender = creature('defender', 20, 20)
    const result = calcolaAzioneSuprema(attacker, defender, 0, () => 0)!
    const [a, b] = squads(attacker, defender, side)
    const resolved = resolveBattleAttack(result, side, a, b)
    expect(resolved.attackerProgression.xpAssegnata).toBe(0)
    expect(resolved.defenderProgression?.xpAssegnata).toBe(1)
    expect(resolved.defender).toMatchObject({ livello: 21, hp: 20 - result.dannoFinale + 2 })
    expect(resolved.defenderAfterImpact.livello).toBe(20)
    expect(resolved.winnerSide).toBe(side === 'A' ? 'B' : 'A')
  })

  it('un normale attacco conserva il danno e non applica costi o XP senza KO', () => {
    const a = creature('A', 5, 12)
    const b = creature('B', 5, 12)
    const result = calcolaDanno(a, b, 0, () => 0, false)!
    const resolved = resolveBattleAttack(result, 'A', [a], [b])
    expect(resolved.attacker.hp).toBe(12)
    expect(resolved.defender.hp).toBe(12 - result.dannoFinale)
    expect(resolved.attackerProgression.xpAssegnata).toBe(0)
    expect(resolved.winnerSide).toBeUndefined()
    expect(resolved.outcome).toBeNull()
  })

  it('gli Arkamon controllati dal gioco non guadagnano EXP né livelli', () => {
    const npc = creature('npc', 14, 13)
    const player = creature('player', 5, 1)
    const ko = calcolaAzioneSuprema(npc, player, 0, () => 0)!
    const resolved = resolveBattleAttack(ko, 'B', [player], [npc], 100, 100, false)
    expect(resolved.defender.hp).toBe(0)
    expect(resolved.attackerProgression).toMatchObject({ xpAssegnata: 0, livelliGuadagnati: 0 })
    expect(resolved.attackerProgression.messaggi.join(' ')).not.toContain('EXP')
    expect(resolved.attacker.livello).toBe(14)

    // Il giocatore cade per il contraccolpo della Suprema: l'NPC sopravvissuto non viene premiato.
    const fragile = creature('player-fragile', 10, 1)
    const sturdyNpc = creature('npc-sturdy', 20, 20)
    const recoil = calcolaAzioneSuprema(fragile, sturdyNpc, 0, () => 0)!
    const survived = resolveBattleAttack(recoil, 'A', [fragile], [sturdyNpc], 100, 100, false)
    expect(survived.defenderProgression).toBeUndefined()
    expect(survived.defender.livello).toBe(20)
    expect(survived.winnerSide).toBe('B')
  })
})
