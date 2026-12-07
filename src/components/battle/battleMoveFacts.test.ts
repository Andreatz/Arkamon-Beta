import { describe, expect, it } from 'vitest'
import { MOSSE } from '@/data/index'
import { battleMoveFacts } from './battleMoveFacts'

describe('battle move facts', () => {
  it('shows healing, not offensive dice, for every healing move', () => {
    const healing = MOSSE.filter((move) => move.effetto === 'CURA_PCT' || move.effetto === 'CURA' || move.effetto === 'CURA_VELENO')
    expect(healing.length).toBeGreaterThan(0)
    for (const move of healing) {
      const facts = battleMoveFacts(move, 60, 'Fuoco')
      expect(facts.kind).toBe('heal')
      expect(facts.label).toContain(String(move.valoreEffetto))
      // 7 dicembre 2026: solo la cura del veleno toglie uno stato.
      expect(facts.detail).toContain(move.effetto === 'CURA_VELENO' ? 'Rimuove il veleno' : 'Non cura gli stati')
      expect(facts.detail).not.toMatch(/\dd6|Efficacia/)
    }
  })
  it('uses the actual Arkamon type matrix and does not add STAB', () => {
    const electric = MOSSE.find((move) => move.tipo === 'Elettro' && !move.effetto && !move.soloStato)!
    expect(battleMoveFacts(electric, 20, 'Acqua').detail).toContain('×2')
    expect(battleMoveFacts(electric, 20, 'Terra').detail).toContain('×0.5')
    expect(battleMoveFacts(electric, 20).detail).not.toContain('Efficacia')
  })
  it('keeps status moves separate from offensive moves and Suprema', () => {
    const status = MOSSE.find((move) => move.soloStato)!
    expect(battleMoveFacts(status, 100).kind).toBe('status')
    expect(battleMoveFacts(status, 100).detail).toContain('non può diventare Suprema')
  })
})
