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

  it('riporta al centro della barra gli HP del giocatore spostati dal vecchio tema', () => {
    const legacy = { 'pokemon-name': { x: 24, y: 35 }, 'pokemon-hp': { x: -42.98821786590854, y: -3.9024796959965116 } }
    const layout = migrateBattleLayout({ ...defaultBattleLayout, playerHp: { ...defaultBattleLayout.playerHp, contentOffsets: legacy } })
    expect(layout.playerHp.contentOffsets).toEqual({ 'pokemon-name': { x: 24, y: 35 } })
    expect('pokemon-hp' in (defaultBattleLayout.playerHp.contentOffsets ?? {})).toBe(false)
    const custom = { 'pokemon-hp': { x: 5, y: 0 } }
    expect(migrateBattleLayout({ playerHp: { ...defaultBattleLayout.playerHp, contentOffsets: custom } }).playerHp.contentOffsets).toEqual(custom)
  })
})
