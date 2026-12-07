import { describe, expect, it } from 'vitest'
import { isExclusiveTrainer, takenByOtherPlayer } from '../trainerExclusivity'

describe('allenatori esclusivi', () => {
  it('tutti gli allenatori sono esclusivi tranne capipalestra, Superquattro e Rivale', () => {
    expect(isExclusiveTrainer(240)).toBe(true) // Matteo Politico, NPC
    expect(isExclusiveTrainer(218)).toBe(true) // Luca del Team Towers a Milano (6 dicembre 2026)
    expect(isExclusiveTrainer(219)).toBe(true) // Matteo del Team Towers a Milano
    expect(isExclusiveTrainer(220)).toBe(false) // Dimitri, capopalestra
    expect(isExclusiveTrainer(313)).toBe(false) // Rivale
    expect(isExclusiveTrainer(257)).toBe(true) // Luchino (7 dicembre 2026)
    expect(isExclusiveTrainer(256)).toBe(true) // Edo, amico rivale
    expect(isExclusiveTrainer(251)).toBe(true) // Ettore
    expect(isExclusiveTrainer(340)).toBe(false) // Rivale della Lega
    expect(isExclusiveTrainer(332)).toBe(false) // Superquattro
  })
  it('battuto dall’altro giocatore, non si sfida più', () => {
    expect(takenByOtherPlayer(218, { allenatoriSconfitti: new Set([218]) })).toBe(true)
    expect(takenByOtherPlayer(218, { allenatoriSconfitti: new Set() })).toBe(false)
  })
})
