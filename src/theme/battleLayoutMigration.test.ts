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
})
