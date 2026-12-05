import { describe, expect, it } from 'vitest'
import { migrateBattleLayout } from './battleLayoutMigration'
import { defaultBattleLayout, defaultBattleSprites, legacyBattleSprites } from './defaultAdminTheme'

describe('migrateBattleLayout', () => {
  it('porta alle nuove inquadrature gli sprite rimasti sulle vecchie posizioni predefinite', () => {
    const layout = migrateBattleLayout({ ...defaultBattleLayout, ...legacyBattleSprites })
    expect(layout.playerSprite).toEqual(defaultBattleSprites.playerSprite)
    expect(layout.enemySprite).toEqual(defaultBattleSprites.enemySprite)
  })

  it('conserva le posizioni personalizzate e completa le chiavi mancanti', () => {
    const custom = { x: 10, y: 50, w: 30, h: 40 }
    const layout = migrateBattleLayout({ playerSprite: custom })
    expect(layout.playerSprite).toEqual(custom)
    expect(layout.enemySprite).toEqual(defaultBattleLayout.enemySprite)
    expect(layout.infoBox).toEqual(defaultBattleLayout.infoBox)
  })

  it('tiene lo sprite di spalle appoggiato all’angolo in basso a sinistra', () => {
    const { playerSprite } = defaultBattleSprites
    expect(playerSprite.x).toBe(0)
    expect(playerSprite.y + playerSprite.h).toBe(100)
  })

  it('riporta nome, livello e HP nelle posizioni di base se restano gli spostamenti del vecchio tema', () => {
    const rect = { x: 56, y: 60, w: 42, h: 10 }
    const legacyPlayer = { 'pokemon-name': { x: 24.00163889533608, y: 35.555691189236114 }, 'pokemon-hp': { x: -42.98821786590854, y: -3.9024796959965116 }, custom: { x: 5, y: 0 } }
    const legacyEnemy = { ...rect, contentX: 1.7472860102111143, contentY: 22.103262287263615, contentOffsets: { 'pokemon-level': { x: -44.22568964278334, y: 0 } } }
    const layout = migrateBattleLayout({ ...defaultBattleLayout, playerHp: { ...rect, contentOffsets: legacyPlayer }, enemyHp: legacyEnemy })
    expect(layout.playerHp).toEqual({ ...rect, contentOffsets: { custom: { x: 5, y: 0 } } })
    expect(layout.enemyHp).toEqual(rect)
    const moved = { ...rect, contentX: 3, contentOffsets: { 'pokemon-name': { x: 2, y: 2 } } }
    expect(migrateBattleLayout({ enemyHp: moved }).enemyHp).toEqual(moved)
  })

})
