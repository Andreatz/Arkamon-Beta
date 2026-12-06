import { describe, expect, it } from 'vitest'
import { isExclusiveTrainer, takenByOtherPlayer } from '../trainerExclusivity'

describe('allenatori esclusivi', () => {
  it('allenatori normali e capi del Team Towers sono esclusivi; capipalestra e rivale no', () => {
    expect(isExclusiveTrainer(240)).toBe(true) // Matteo Politico, NPC
    expect(isExclusiveTrainer(218)).toBe(true) // Luca del Team Towers a Milano (6 dicembre 2026)
    expect(isExclusiveTrainer(219)).toBe(true) // Matteo del Team Towers a Milano
    expect(isExclusiveTrainer(220)).toBe(false) // Dimitri, capopalestra
    expect(isExclusiveTrainer(313)).toBe(false) // Rivale
    expect(isExclusiveTrainer(257)).toBe(false) // Luchino, PVP
  })
  it('battuto dall’altro giocatore, non si sfida più', () => {
    expect(takenByOtherPlayer(218, { allenatoriSconfitti: new Set([218]) })).toBe(true)
    expect(takenByOtherPlayer(218, { allenatoriSconfitti: new Set() })).toBe(false)
  })
})
