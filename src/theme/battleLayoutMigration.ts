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
  return layout
}
