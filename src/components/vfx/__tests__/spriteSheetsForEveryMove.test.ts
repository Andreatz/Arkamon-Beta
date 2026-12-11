import { describe, expect, it } from 'vitest'
import { MOSSE } from '@data/index'
import { defaultBattleLayout } from '@/theme/defaultAdminTheme'
import { getBattleVfxAnchorPosition } from '../battleVfxPosition'
import { MOVE_VFX_REUSE, getMoveVfxSpriteAssignment } from '../moveVfxAssignments'
import { resolveMoveVfxAsset, resolveMoveVfxRecipe } from '../resolveMoveVfxAsset'

// 11 dicembre 2026 (richiesta dell'utente): in battaglia solo sprite sheet, sempre sul bersaglio o su chi usa la mossa.
describe('VFX delle mosse', () => {
  it('ogni mossa del gioco ha uno sprite sheet, senza ricette CSS né GIF', () => {
    for (const move of MOSSE) {
      const asset = resolveMoveVfxAsset(move)
      expect(asset.kind, move.nome).toBe('sprite-sheet')
      expect(asset.id, move.nome).toMatch(/^moveset:\d{3}$/)
      expect(resolveMoveVfxRecipe(move), move.nome).toBeUndefined()
      expect(['target', 'self'], move.nome).toContain(asset.anchor)
    }
  })

  it('le mosse senza sprite proprio riusano quello di una mossa con lo stesso effetto di stato', () => {
    expect(MOVE_VFX_REUSE.length).toBe(240)
    for (const entry of MOVE_VFX_REUSE) {
      const move = MOSSE.find((candidate) => candidate.id === entry.gameMoveId)!
      const source = MOSSE.find((candidate) => candidate.id === Number(entry.reusedFrom.split(' ')[0]))!
      expect(getMoveVfxSpriteAssignment(move)?.assetId, move.nome).toBe(entry.assetId)
      expect(move.effetto ?? null, move.nome).toBe(source.effetto ?? null)
    }
  })

  it('un effetto ad area si centra sul bersaglio, non sul centro dello schermo', () => {
    for (const side of ['A', 'B'] as const) {
      expect(getBattleVfxAnchorPosition(defaultBattleLayout, side, 'center')).toEqual(getBattleVfxAnchorPosition(defaultBattleLayout, side, 'target'))
    }
  })
})
