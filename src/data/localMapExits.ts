import type { LocalMapDefinition } from './localMaps/types'

/**
 * Entrate e uscite delle mappe locali (5 dicembre 2026, ricontrollate sul documento INTERAZIONI e sulle foto
 * «Interazioni»). I numeri sono quelli dei pallini delle foto («Punto N»).
 *
 * Ogni accesso collega uno o due pallini a un luogo vicino: le coppie («ENT 1/50», «USC 37/46») sono le due
 * strade che escono dallo stesso lato della pittura; il giocatore 1 usa la prima, il giocatore 2 la seconda.
 * - `entry`: l'ingresso del documento, dove si arriva quando non c'è un accesso verso il luogo di provenienza.
 * - `alsoFrom`: altri luoghi di provenienza che arrivano su quell'accesso.
 *
 * Ogni accesso è anche un'uscita verso il suo luogo («Verso X · 1 movimento»), compreso l'ingresso, che
 * riporta da dove si è venuti; l'ingresso di Venezia da Pordenone fa eccezione: a Pordenone si torna dalla mappa
 * principale, e solo dopo la prima sfida.
 * Restano senza accessi le mappe di cui il documento non li indica (Percorsi 3, 8 e 11): lì si
 * arriva al pallino d'ingresso della rete e le uscite si aggiungono dall'editor Admin.
 */
export interface LocalMapAccess {
  place: string
  points: readonly number[]
  entry?: true
  alsoFrom?: readonly string[]
}

const a = (place: string, points: number[], entry?: true, alsoFrom?: string[]): LocalMapAccess => ({ place, points, entry, alsoFrom })

export const LOCAL_MAP_ACCESS: Readonly<Record<string, readonly LocalMapAccess[]>> = {
  // 5 dicembre 2026: dopo la prima sfida si resta a Pordenone e il pallino più in basso porta a Venezia.
  Pordenone: [a('Venezia', [9])],
  Venezia: [a('Pordenone', [1, 47], true), a('Percorso_1', [20, 29])],
  // Il pallino 15 è la linea rossa verso il Percorso 15, chiusa fino alla Lega.
  Percorso_1: [a('Venezia', [1, 50], true), a('Piacenza', [37, 46]), a('Percorso_15', [15], undefined, ['Via_Vittoria_3'])],
  Piacenza: [a('Percorso_1', [1, 40], true), a('Percorso_2', [14, 53])],
  Percorso_2: [a('Piacenza', [1, 5], true), a('Milano', [35]), a('Percorso_4', [33])],
  // 7 dicembre 2026 (richiesta dell'utente): Milano ha le uscite verso i percorsi, in basso verso il 2 e in alto verso il 3.
  Milano: [a('Percorso_2', [1, 16], true), a('Percorso_3', [56, 51])],
  // 7 dicembre 2026: finché Asso non è battuto il Percorso 5 è chiuso; le stesse uscite portano direttamente al Percorso 6.
  Percorso_4: [a('Percorso_2', [1, 8], true), a('Percorso_5', [39, 41], undefined, ['Percorso_6'])],
  Percorso_5: [a('Percorso_4', [41, 3], true), a('Grosseto', [8, 1]), a('Percorso_6', [44, 37])],
  // Chi arriva dal Percorso 4 (Percorso 5 chiuso) entra dagli stessi pallini; le uscite tornano al Percorso 4 (EXIT_DETOURS).
  Percorso_6: [a('Percorso_5', [1, 12], true, ['Percorso_4']), a('Torino', [28, 36])],
  Torino: [a('Percorso_6', [1], true), a('Percorso_6', [4])],
  // 35: «BLOCCO 35 (Roma)», la linea rossa verso il Percorso 15, chiusa fino alla Lega.
  Grosseto: [a('Percorso_5', [1, 11], true), a('Civitavecchia', [28]), a('Roma', [35], undefined, ['Percorso_15', 'Via_Vittoria_3'])],
  Civitavecchia: [a('Roma', [37, 45])],
  Percorso_7: [a('Civitavecchia', [23, 36], true), a('Cagliari', [5, 1])],
  // 7 dicembre 2026 (richiesta dell'utente): dal molo 24 di Cagliari la nave porta gratis a Palermo (pallino 46) e ritorno.
  // Il Percorso 8 si raggiunge di nuovo dalla mappa principale dopo gli eventi dell'Etna.
  Cagliari: [a('Percorso_7', [18, 25], true), a('Palermo', [24], undefined, ['Percorso_8'])],
  Palermo: [a('Percorso_8', [55], true), a('Cagliari', [46]), a('Percorso_9', [18, 30])],
  Percorso_9: [a('Palermo', [1, 11], true), a('ReggioCalabria', [41, 36])],
  ReggioCalabria: [a('Percorso_9', [40, 38], true), a('Percorso_10', [22, 20])],
  Percorso_10: [a('ReggioCalabria', [1, 12], true), a('Foggia', [40, 33])],
  Foggia: [a('Percorso_10', [1, 53], true), a('Percorso_11', [41]), a('Percorso_12', [12, 9])],
  Percorso_12: [a('Foggia', [39, 31], true), a('Napoli', [12]), a('Percorso_13', [1])],
  Napoli: [a('Percorso_12', [10, 15], true)],
  Percorso_13: [a('Percorso_12', [1, 7], true), a('Percorso_14', [36, 31])],
  Percorso_14: [a('Percorso_13', [8, 1], true), a('Pescara', [48, 37])],
  Pescara: [a('Percorso_14', [38, 39], true), a('Percorso_15', [1, 54])],
  // Percorso 15, Parte 1: dal documento entra Maggi all'1 e Melia al 9.
  Percorso_15: [a('Pescara', [1, 9], true), a('Via_Vittoria_3', [25, 36])],
  Via_Vittoria_3: [a('Percorso_15', [31], true), a('Grosseto', [1]), a('Roma', [10]), a('Percorso_1', [33])],
  Roma: [a('Percorso_15', [37, 42], true, ['Via_Vittoria_3']), a('Civitavecchia', [33])],
  Leggendario_Percorso_3: [a('Percorso_3', [34, 1], true)],
  // 8 dicembre 2026: la Lega di Roma si lascia dall'ingresso in basso dell'arena.
  // 9 dicembre 2026: dall'arena (2) si sale alle Sale della Lega; dalle Sale si torna all'arena dall'ingresso (9).
  Lega_Roma: [a('Roma', [1], true), a('Lega_2', [2])],
  Lega_2: [a('Lega_Roma', [9], true)],
  Nascondiglio_Team_Towers: [a('Percorso_9', [1], true)],
}

/** L'ingresso di Venezia da Pordenone non è un'uscita (vedi sopra). */
const NO_EXIT = new Set(['Pordenone'])

function nodeByNumber(map: LocalMapDefinition): Map<number, string> {
  const result = new Map<number, string>()
  for (const node of map.nodes) {
    const number = Number(node.label?.replace('Punto ', ''))
    if (Number.isInteger(number)) result.set(number, node.id)
  }
  return result
}

/** Uscite di una mappa, per identificatore del pallino. */
export function builtInExits(map: LocalMapDefinition): Record<string, string> {
  const ids = nodeByNumber(map)
  const result: Record<string, string> = {}
  for (const access of LOCAL_MAP_ACCESS[map.id] ?? []) {
    if (NO_EXIT.has(access.place)) continue
    for (const point of access.points) {
      const id = ids.get(point)
      if (id && !result[id]) result[id] = access.place
    }
  }
  return result
}

/**
 * Pallino d'arrivo in una mappa per chi viene da uno dei luoghi indicati: l'accesso verso quel luogo, altrimenti
 * l'ingresso del documento, altrimenti il pallino d'ingresso della rete. Nelle coppie il giocatore 1 prende il
 * primo pallino e il giocatore 2 il secondo; un pallino chiuso da una strada bloccata lascia il posto all'altro.
 */
export function localMapArrival(map: LocalMapDefinition, from: readonly (string | undefined)[], playerId: 1 | 2, closed: ReadonlySet<string> = new Set()): string {
  return localMapArrivalGroup(map, from, playerId, closed)[0]
}

/**
 * Come `localMapArrival`, con dopo il pallino d'arrivo gli altri pallini dello stesso accesso: gli eventi all'arrivo
 * messi su uno dei due ingressi (la telefonata del Percorso 10) partono per chi entra dall'uno o dall'altro.
 */
export function localMapArrivalGroup(map: LocalMapDefinition, from: readonly (string | undefined)[], playerId: 1 | 2, closed: ReadonlySet<string> = new Set()): string[] {
  const ids = nodeByNumber(map)
  const accesses = LOCAL_MAP_ACCESS[map.id] ?? []
  const origins = from.filter((place): place is string => !!place)
  const matching = accesses.filter((access) => origins.includes(access.place) || access.alsoFrom?.some((place) => origins.includes(place)))
  const candidates = [...matching.filter((access) => access.entry), ...matching.filter((access) => !access.entry), ...accesses.filter((access) => access.entry)]
  for (const access of candidates) {
    const open = access.points.map((point) => ids.get(point)).filter((id): id is string => !!id && !closed.has(id))
    if (open.length) {
      const node = open[(playerId - 1) % open.length]
      return [node, ...open.filter((id) => id !== node)]
    }
  }
  return [map.startNode]
}
