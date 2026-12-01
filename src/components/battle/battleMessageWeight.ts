/**
 * Peso dei messaggi di battaglia (29 novembre 2026). I messaggi comuni (mosse, danni, efficacia,
 * stati) passano nel nastro leggero; KO, cambi, catture, livelli, esito, Suprema ed errori di
 * salvataggio tengono il riquadro grande.
 */
const MAJOR = /\bKO\b|esaust|è caduto|catturat|scappat|salito al livello|evolv|Hai vinto|Hai perso|manda in campo|entra in campo|Suprema|non salvat|non usat|non può salvare|Nessun posto|Scegli un Arkamon/i

export function isMajorBattleMessage(lines: readonly string[]): boolean {
  return lines.some((line) => MAJOR.test(line))
}
