import type { AdminBattleLayout, AdminLayoutRect } from './adminThemeTypes'
import { defaultBattleLayout, defaultBattleSprites, legacyBattleSprites } from './defaultAdminTheme'

function sameRect(rect: AdminLayoutRect, other: AdminLayoutRect): boolean {
  return rect.x === other.x && rect.y === other.y && rect.w === other.w && rect.h === other.h
}

/** Aggiorna gli sprite rimasti alle vecchie posizioni predefinite; quelli personalizzati restano. */
export function migrateBattleLayout(saved?: Partial<AdminBattleLayout>): AdminBattleLayout {
  const layout: AdminBattleLayout = { ...defaultBattleLayout, ...saved }
  for (const key of Object.keys(defaultBattleSprites) as (keyof typeof defaultBattleSprites)[]) {
    const rect = saved?.[key]
    if (rect && sameRect(rect, legacyBattleSprites[key])) layout[key] = { ...rect, ...defaultBattleSprites[key] }
  }
  // 5 dicembre 2026: il vecchio tema spostava i numeri degli HP del giocatore sul bordo sinistro della barra, sotto
  // il medaglione. Chi ha ancora quello spostamento torna al centro, come la barra dell'avversario.
  const hp = layout.playerHp?.contentOffsets?.['pokemon-hp']
  if (hp && Math.abs(hp.x - LEGACY_PLAYER_HP_OFFSET.x) < 0.01 && Math.abs(hp.y - LEGACY_PLAYER_HP_OFFSET.y) < 0.01) {
    const { 'pokemon-hp': _legacy, ...offsets } = layout.playerHp.contentOffsets!
    layout.playerHp = { ...layout.playerHp, contentOffsets: offsets }
  }
  return layout
}

const LEGACY_PLAYER_HP_OFFSET = { x: -42.98821786590854, y: -3.9024796959965116 }
