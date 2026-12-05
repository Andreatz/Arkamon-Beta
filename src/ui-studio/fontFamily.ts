/**
 * Shared font lookup is independent of the editor's image catalog.
 * 21 novembre 2026: il gioco usa un solo carattere per i titoli e i comandi; dal 5 dicembre 2026 è di nuovo
 * Norwester. Gli identificatori salvati nei progetti (`norwester`, `chela`, `azonix`, `system`, font importati)
 * restano leggibili ma vengono tutti risolti nel carattere del gioco.
 */
export const GAME_FONT_STACK = "'Arkamon Norwester', 'Arial Narrow', Arial, sans-serif"
export function getUiFontFamily(_id: string): string {
  return GAME_FONT_STACK
}
