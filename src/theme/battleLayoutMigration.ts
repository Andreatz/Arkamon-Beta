import type { AdminBattleLayout, AdminLayoutRect } from './adminThemeTypes'
import { defaultBattleLayout, defaultBattleSprites, defaultBattleSquads, legacyBattleSprites, legacyBattleSquads } from './defaultAdminTheme'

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
  for (const key of Object.keys(defaultBattleSquads) as (keyof typeof defaultBattleSquads)[]) {
    const rect = saved?.[key]
    if (rect && sameRect(rect, legacyBattleSquads[key])) layout[key] = { ...rect, ...defaultBattleSquads[key] }
  }
  // 5 dicembre 2026: il vecchio tema spostava nome, livello e numeri degli HP fuori dal centro delle targhe
  // (sopra le cornici e sotto il medaglione). Chi ha ancora quegli spostamenti torna alla posizione di base.
  for (const key of ['enemyHp', 'playerHp'] as const) {
    const legacy = LEGACY_HP_LAYOUT[key]
    const rect = layout[key]
    if (!rect) continue
    const offsets = Object.fromEntries(Object.entries(rect.contentOffsets ?? {})
      .filter(([text, offset]) => !(legacy.offsets[text] && near(offset, legacy.offsets[text]))))
    const groupLegacy = near({ x: rect.contentX ?? 0, y: rect.contentY ?? 0 }, legacy.group)
    const { contentX, contentY, contentOffsets: _offsets, ...base } = rect
    layout[key] = {
      ...base,
      ...(groupLegacy ? {} : { ...(contentX !== undefined ? { contentX } : {}), ...(contentY !== undefined ? { contentY } : {}) }),
      ...(Object.keys(offsets).length ? { contentOffsets: offsets } : {}),
    }
  }
  return layout
}

type Offset = { x: number; y: number }
const near = (a: Offset, b: Offset) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01
const LEGACY_HP_LAYOUT: Record<'enemyHp' | 'playerHp', { group: Offset; offsets: Record<string, Offset> }> = {
  enemyHp: {
    group: { x: 1.747, y: 22.103 },
    offsets: { 'pokemon-name': { x: 13.437, y: 13.333 }, 'pokemon-level': { x: -44.226, y: 0 }, 'pokemon-hp': { x: -75.857, y: -22.564 } },
  },
  playerHp: {
    group: { x: 0, y: 0 },
    offsets: { 'pokemon-name': { x: 24.002, y: 35.556 }, 'pokemon-level': { x: -31.595, y: 32.107 }, 'pokemon-hp': { x: -42.988, y: -3.902 } },
  },
}
