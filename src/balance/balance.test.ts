import { TEAM_LEVEL_GAP } from '@/engine/teamLevelCap'
import { describe, expect, it } from 'vitest'
import { ALLENATORI, INCONTRI } from '@/data'
import { seededRng, simulateBattle } from './battleSimulator'
import { playerOneTrainers, progressionOrder, recommendedLevel, teamFromMembers, trainerTeam, verdictFor, winRate } from './balanceReport'

const team = (level: number) => teamFromMembers([{ species: 1, level }, { species: 5, level }, { species: 9, level }])

describe('simulatore di lotta', () => {
  it('è deterministico con lo stesso seme', () => {
    const run = () => simulateBattle(team(20), team(20), seededRng(42))
    const first = run(), second = run()
    expect(second.winner).toBe(first.winner)
    expect(second.actions).toBe(first.actions)
  })

  it('una squadra molto più forte vince quasi sempre e sale di livello con i KO', () => {
    const rng = seededRng(7)
    let wins = 0, levels = 0
    for (let run = 0; run < 100; run++) {
      const result = simulateBattle(team(40), team(15), rng)
      if (result.winner === 'A') wins += 1
      levels += result.levelsGainedByA
      expect(result.knockoutsByA).toBeLessThanOrEqual(3)
    }
    expect(wins).toBeGreaterThanOrEqual(98)
    expect(levels).toBeGreaterThan(0)
  })

  it('lo specchio a pari livello resta vicino al 50%', () => {
    const rate = winRate(() => team(30), () => team(30), 400, 11)
    expect(rate).toBeGreaterThan(0.3)
    expect(rate).toBeLessThan(0.7)
  })

  it('i KO del giocatore non superano la fascia di livelli della squadra', () => {
    const rng = seededRng(3)
    const result = simulateBattle(teamFromMembers([{ species: 1, level: 30 }, { species: 5, level: 25 }]), team(10), rng)
    const levels = result.teamA.map((member) => member.livello)
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThanOrEqual(TEAM_LEVEL_GAP)
  })
})

describe('modello del rapporto', () => {
  it('ordina il viaggio da Venezia alla Lega', () => {
    const order = progressionOrder(ALLENATORI, INCONTRI).map((step) => step.location)
    expect(order[0]).toBe('Venezia')
    expect(order[order.length - 1]).toBe('Lega')
    expect(order.indexOf('Milano')).toBeLessThan(order.indexOf('Torino'))
    expect(order.indexOf('Pescara')).toBeLessThan(order.indexOf('Roma'))
  })

  it('nella Lega il giocatore 1 affronta quattro Superquattro e il Campione', () => {
    const lega = progressionOrder(ALLENATORI, INCONTRI).find((step) => step.location === 'Lega')!
    const faced = playerOneTrainers(lega)
    expect(faced.filter((trainer) => trainer.tipo === 'Superquattro')).toHaveLength(4)
    expect(faced[faced.length - 1].rivale).toBe(true)
  })

  it('il livello consigliato cresce con la forza dell\'avversario', () => {
    const options = { runs: 60, target: 0.7, seed: 5 }
    const weak = ALLENATORI.find((trainer) => trainer.luogo === 'Percorso_1')!
    const strong = ALLENATORI.find((trainer) => trainer.luogo === 'Pescara')!
    const uniform = (level: number) => team(level)
    const low = recommendedLevel(uniform, () => trainerTeam(weak, 5), options, 1)
    const high = recommendedLevel(uniform, () => trainerTeam(strong, 5), options, 1)
    expect(low.level).toBeLessThan(high.level)
    expect(low.rate).toBeGreaterThanOrEqual(0.7)
  })

  it('classifica le probabilità di vittoria', () => {
    expect(verdictFor(0.2)).toBe('muro')
    expect(verdictFor(0.5)).toBe('duro')
    expect(verdictFor(0.8)).toBe('equo')
    expect(verdictFor(0.99)).toBe('facile')
  })
})

describe('scenari di progressione', () => {
  it('lo scenario essenziale affronta solo Capipalestra e Lega, con una squadra più bassa', async () => {
    const { traceProgression, facedIn } = await import('./balanceReport')
    const steps = progressionOrder(ALLENATORI, INCONTRI)
    const full = traceProgression(steps, 'completo', 1)
    const essential = traceProgression(steps, 'essenziale', 1)
    const gym = ALLENATORI.find((trainer) => trainer.tipo === 'Capopalestra' && trainer.luogo === 'Milano')!
    expect(facedIn('essenziale', gym)).toBe(true)
    expect(facedIn('essenziale', ALLENATORI.find((trainer) => trainer.tipo === 'NPC')!)).toBe(false)
    // Livello medio: con la fascia di dieci livelli una cattura può pareggiare il massimo.
    const level = (trace: typeof full) => { const team = trace.snapshots.get(gym.id)!; return team.reduce((sum, member) => sum + member.level, 0) / team.length }
    expect(level(essential)).toBeLessThan(level(full))
    expect(essential.locations.get('Lega')!.cumulative).toBeLessThan(full.locations.get('Lega')!.cumulative)
  })
})
