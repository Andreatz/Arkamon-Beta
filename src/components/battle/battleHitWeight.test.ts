import { describe, expect, it } from 'vitest'
import { MOSSE } from '@data/index'
import { damageRevealShake } from './battleCinematics'
import { resolveMoveVfxProfile, VFX_TRAVEL_BY_ARCHETYPE } from '@/components/vfx/moveVfxProfiles'
import { projectileTransition } from '@/components/vfx/MoveVfxLayer'


describe('peso del colpo (audit fase 5)', () => {
  it('ferma l’immagine fra 60 e 90 ms per ogni colpo fisico, e non per cure o stati', () => {
    for (const move of MOSSE) {
      const { intensity, archetype, feedback } = resolveMoveVfxProfile(move)
      if (intensity === 'subtle' || archetype === 'heal') expect(feedback.hitStopMs, move.nome).toBe(0)
      else {
        expect(feedback.hitStopMs, move.nome).toBeGreaterThanOrEqual(60)
        expect(feedback.hitStopMs, move.nome).toBeLessThanOrEqual(90)
      }
    }
  })

  it('assegna a ogni mossa un percorso coerente con la sua famiglia', () => {
    for (const move of MOSSE) {
      const profile = resolveMoveVfxProfile(move)
      expect(profile.travel, move.nome).toBe(VFX_TRAVEL_BY_ARCHETYPE[profile.archetype])
      if (profile.archetype === 'heal' || profile.archetype === 'status') expect(profile.travel).toBe('burst')
    }
  })

  it('fa arrivare il proiettile all’impatto invece che a fine effetto', () => {
    const transition = projectileTransition(1.2, 450, 1200, 1) as { left?: { duration: number } }
    expect(transition.left?.duration).toBeCloseTo(0.45)
    expect(projectileTransition(1.2, 450, 1200, 2)).toMatchObject({ left: { duration: 0.225 } })
    expect(projectileTransition(1.2, undefined, 1200, 1)).not.toHaveProperty('left')
    expect(projectileTransition(0, 450, 1200, 1)).not.toHaveProperty('left')
  })

  it('scuote il bersaglio in proporzione al danno rivelato', () => {
    expect(damageRevealShake(0, 20)).toBeNull()
    const scratch = damageRevealShake(1, 40)!, half = damageRevealShake(20, 40)!, ko = damageRevealShake(5, 40, true)!
    expect(half.px).toBeGreaterThan(scratch.px)
    expect(half.ms).toBeGreaterThan(scratch.ms)
    expect(ko.px).toBeGreaterThanOrEqual(half.px)
  })
})
