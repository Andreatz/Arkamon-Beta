import suppliedTheme from './arkamon-theme.json'
import type { AdminBattleLayout, AdminTheme } from './adminThemeTypes'

/**
 * 28 novembre 2026: lo sprite di spalle è un mezzobusto appoggiato all'angolo in basso
 * a sinistra (il rettangolo è la finestra visibile, vedi backSpriteFraming.ts) e lo
 * sprite frontale è più grande, con lo stesso appoggio in basso a destra di prima.
 */
export const defaultBattleSprites = {
  playerSprite: { x: 0, y: 40, w: 36, h: 60 },
  enemySprite: { x: 66, y: 1, w: 27, h: 48 },
}
/** Posizioni predefinite precedenti: un tema salvato che le usa ancora riceve le nuove. */
export const legacyBattleSprites = {
  playerSprite: { x: 6, y: 47, w: 23, h: 41 },
  enemySprite: { x: 74, y: 14, w: 19, h: 34 },
}

export const defaultBattleLayout = {
  ...suppliedTheme.layouts.battle,
  ...defaultBattleSprites,
  playerSupreme: { x: 86, y: 72, w: 13, h: 20 },
  enemySupreme: { x: 54, y: 19, w: 14, h: 24 },
} satisfies AdminBattleLayout
export const defaultMainMapNodePositions = suppliedTheme.layouts.mainMapNodes
export const defaultMainMapRoads = suppliedTheme.layouts.mainMapRoads
export const defaultMainMapUiLayout = suppliedTheme.layouts.mainMapUi
export const defaultLuogoLayout = suppliedTheme.layouts.luogo
// The imported theme predates the circular portrait deposit. Its old rectangles
// are migrated on import, and new games must use the same current geometry.
export const defaultDepositLayout = {
  hud: { x: 31.5, y: 4.4, w: 62, h: 6.2 },
  boxGrid: { x: 31.5, y: 12.5, w: 62, h: 79 },
  teamPanel: { x: 1.9, y: 2, w: 27.1, h: 92.5 },
  infoBar: { x: 31.5, y: 93, w: 67, h: 6 },
}
export const defaultEvolutionLayout = suppliedTheme.layouts.evolution
export const defaultAdminTheme: AdminTheme = {
  ...suppliedTheme,
  layouts: { ...suppliedTheme.layouts, battle: defaultBattleLayout, deposit: defaultDepositLayout },
}

export function cloneAdminTheme(theme: AdminTheme): AdminTheme {
  // Text offsets and the studio document must not share references with undo snapshots.
  return JSON.parse(JSON.stringify(theme)) as AdminTheme
}
