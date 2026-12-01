import type { LocalMapDefinition } from './localMaps/types'

/**
 * Uscite delle mappe locali con la destinazione scritta dall'utente nel documento «Interazioni»
 * (INTERAZIONI.docx, schedato in «Interazioni per mappa» il 23–28 novembre 2026) o nei blocchi
 * delle strade del 24 novembre. Le chiavi sono i numeri dei pallini delle foto («Punto N»).
 * Solo le uscite con la destinazione scritta: le altre si aggiungono dall'editor Admin.
 *
 * Sono indicazioni per il giocatore: per cambiare luogo si torna sempre alla mappa principale.
 */
export const LOCAL_MAP_EXITS: Readonly<Record<string, Readonly<Record<number, string>>>> = {
  // 1° dicembre 2026: uscite del documento INTERAZIONI.pdf (Venezia, Piacenza, Torino, Cagliari, Palermo,
  // Percorsi 9 e 10, Napoli, Pescara, Percorso 15).
  Venezia: { 20: 'Percorso_1', 29: 'Percorso_1' },
  // Linea rossa Percorso 1 – Via Vittoria, chiusa fino alla Lega.
  Percorso_1: { 15: 'Percorso_15', 37: 'Piacenza', 46: 'Piacenza' },
  Piacenza: { 14: 'Percorso_2', 53: 'Percorso_2' },
  Percorso_2: { 35: 'Milano', 33: 'Percorso_4' },
  Torino: { 4: 'Percorso_6' },
  Percorso_5: { 41: 'Percorso_4', 3: 'Percorso_4', 8: 'Grosseto', 1: 'Grosseto', 44: 'Percorso_6', 37: 'Percorso_6' },
  Percorso_7: { 5: 'Cagliari', 1: 'Cagliari' },
  Cagliari: { 24: 'Percorso_8' },
  Palermo: { 18: 'Percorso_9', 30: 'Percorso_9' },
  Percorso_9: { 41: 'ReggioCalabria', 36: 'ReggioCalabria' },
  Percorso_10: { 40: 'Foggia', 33: 'Foggia' },
  Percorso_12: { 12: 'Napoli', 1: 'Percorso_13' },
  Napoli: { 10: 'Percorso_12', 15: 'Percorso_12' },
  Pescara: { 1: 'Percorso_15', 54: 'Percorso_15' },
  Percorso_15: { 25: 'Via_Vittoria_3', 36: 'Via_Vittoria_3' },
  Via_Vittoria_3: { 1: 'Grosseto', 10: 'Roma', 33: 'Percorso_1' },
  Grosseto: { 28: 'Civitavecchia', 35: 'Roma' },
  Civitavecchia: { 37: 'Roma', 45: 'Roma' },
  Foggia: { 41: 'Percorso_11', 12: 'Percorso_12', 9: 'Percorso_12' },
  Roma: { 33: 'Civitavecchia', 37: 'Percorso_15', 42: 'Percorso_15' },
}

/** Uscite di una mappa, per identificatore del pallino. */
export function builtInExits(map: LocalMapDefinition): Record<string, string> {
  const table = LOCAL_MAP_EXITS[map.id]
  if (!table) return {}
  const result: Record<string, string> = {}
  for (const node of map.nodes) {
    const number = Number(node.label?.replace('Punto ', ''))
    if (Number.isInteger(number) && table[number]) result[node.id] = table[number]
  }
  return result
}
