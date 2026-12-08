export type { LocalMapPoint, LocalMapNode, LocalMapRoad, LocalMapDefinition } from './localMaps/types'
import type { LocalMapDefinition } from './localMaps/types'
import { Cagliari } from './localMaps/Cagliari'
import { Foggia } from './localMaps/Foggia'
import { Milano } from './localMaps/Milano'
import { Napoli } from './localMaps/Napoli'
import { Palermo } from './localMaps/Palermo'
import { Percorso1 } from './localMaps/Percorso_1'
import { Percorso13 } from './localMaps/Percorso_13'
import { Percorso14 } from './localMaps/Percorso_14'
import { Percorso15 } from './localMaps/Percorso_15'
import { Percorso2 } from './localMaps/Percorso_2'
import { Percorso4 } from './localMaps/Percorso_4'
import { Piacenza } from './localMaps/Piacenza'
import { ReggioCalabria } from './localMaps/ReggioCalabria'
import { Roma } from './localMaps/Roma'
import { Torino } from './localMaps/Torino'
import { Venezia } from './localMaps/Venezia'
import { Percorso9 } from './localMaps/Percorso_9'
import { Percorso10 } from './localMaps/Percorso_10'
import { Percorso12 } from './localMaps/Percorso_12'
import { Pescara } from './localMaps/Pescara'
import { ViaVittoria3 } from './localMaps/Via_Vittoria_3'
import { Civitavecchia } from './localMaps/Civitavecchia'
import { Grosseto } from './localMaps/Grosseto'
import { LeggendarioPercorso3 } from './localMaps/Leggendario_Percorso_3'
import { LeggendarioPercorso11 } from './localMaps/Leggendario_Percorso_11'
import { LeggendarioPercorso12 } from './localMaps/Leggendario_Percorso_12'
import { NascondiglioTeamTowers } from './localMaps/Nascondiglio_Team_Towers'
import { Percorso5 } from './localMaps/Percorso_5'
import { Percorso6 } from './localMaps/Percorso_6'
import { Percorso7 } from './localMaps/Percorso_7'
import { Percorso8 } from './localMaps/Percorso_8'
import { Percorso3 } from './localMaps/Percorso_3'
import { Percorso11 } from './localMaps/Percorso_11'
import { Pordenone } from './localMaps/Pordenone'
import { Lega2 } from './localMaps/Lega_2'
import { LegaRoma } from './localMaps/Lega_Roma'

// Coordinate, identificatori e strade conservati; un modulo per ciascuna foto.
export const LOCAL_MAPS: Readonly<Record<string, LocalMapDefinition>> = {
  'Cagliari': Cagliari,
  'Foggia': Foggia,
  'Milano': Milano,
  'Napoli': Napoli,
  'Palermo': Palermo,
  'Percorso_1': Percorso1,
  // 1° dicembre 2026 (documento INTERAZIONI): le pitture tornano ai loro percorsi. Percorso 13 e 14
  // hanno le pitture «Percorso_13» e «Percorso_14»; il Percorso 15 è la Parte 1 («Percorso_15-1»).
  'Percorso_13': Percorso13,
  'Percorso_14': Percorso14,
  'Percorso_15': Percorso15,
  'Percorso_2': Percorso2,
  'Percorso_4': Percorso4,
  'Piacenza': Piacenza,
  'ReggioCalabria': ReggioCalabria,
  'Roma': Roma,
  'Torino': Torino,
  'Venezia': Venezia,
  // Reti del 23 novembre 2026 dalle foto «Interazioni»: città, Percorsi 5–8 e luoghi nascosti.
  'Civitavecchia': Civitavecchia,
  'Grosseto': Grosseto,
  'Leggendario_Percorso_3': LeggendarioPercorso3,
  'Leggendario_Percorso_11': LeggendarioPercorso11,
  'Leggendario_Percorso_12': LeggendarioPercorso12,
  'Nascondiglio_Team_Towers': NascondiglioTeamTowers,
  'Percorso_5': Percorso5,
  'Percorso_6': Percorso6,
  'Percorso_7': Percorso7,
  'Percorso_8': Percorso8,
  // Reti del 24 novembre 2026: Percorsi 9, 10 e 12, Pescara e terza mappa di Via Vittoria.
  'Percorso_9': Percorso9,
  'Percorso_10': Percorso10,
  'Percorso_12': Percorso12,
  'Pescara': Pescara,
  // Parte 2 del Percorso 15 («Percorso_15-2»): luogo nascosto raggiunto dal Percorso 15.
  'Via_Vittoria_3': ViaVittoria3,
  // Reti del 28 novembre 2026: Percorsi 3 e 11, Pordenone (apertura del gioco, fuori dalla mappa
  // principale) e seconda mappa della Lega, registrata per l'editor ma non ancora raggiungibile.
  'Percorso_3': Percorso3,
  'Percorso_11': Percorso11,
  'Pordenone': Pordenone,
  'Lega_2': Lega2,
  // 8 dicembre 2026: la Lega di Roma ha la sua mappa (l'arena); le sale dei Superquattro stanno nella schermata della Lega.
  'Lega_Roma': LegaRoma,
}

export function getLocalMap(id: string): LocalMapDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(LOCAL_MAPS, id) ? LOCAL_MAPS[id] : undefined
}
