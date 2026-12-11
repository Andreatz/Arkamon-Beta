/**
 * Animazioni d'ambiente delle mappe locali dipinte: barche che ondeggiano e fontane con zampilli.
 * Coordinate in percentuale dell'immagine intera (come i pallini).
 * Le barche usano un ritaglio della pittura stessa: `w` e `h` sono la finestra del ritaglio.
 *
 * 11 dicembre 2026 (richiesta dell'utente): posizioni rilette sulle pitture 8K del 10 dicembre (quelle di prima
 * venivano dalle vecchie pitture e cadevano su case e piazze vuote). Le animazioni sono legate alla pittura, non
 * al luogo: Reggio Calabria dopo il terremoto usa un'altra pittura e non ha animazioni.
 * `size` è la larghezza della vasca; `jets: false` per le fontane-monumento (obelischi, colonne, gruppi
 * scultorei), dove gli zampilli coprirebbero la statua: restano increspature e riflessi.
 */
export interface AmbientBoat { x: number; y: number; w: number; h: number }
export interface AmbientFountain { x: number; y: number; size: number; jets?: boolean }
export interface LocalMapAmbience { boats: AmbientBoat[]; fountains: AmbientFountain[] }

const boat = (x: number, y: number, w = 3, h = 2.5): AmbientBoat => ({ x, y, w, h })
const fountain = (x: number, y: number, size: number, jets = true): AmbientFountain => (jets ? { x, y, size } : { x, y, size, jets })

/** Per nome del file della pittura (senza cartella né estensione). */
export const LOCAL_MAP_AMBIENCE: Readonly<Record<string, LocalMapAmbience>> = {
  Venezia: {
    boats: [
      boat(93, 14.5, 7.5, 12), boat(27.8, 17.2), boat(37.2, 38.9), boat(45.4, 41.5, 3.6, 3), boat(21.3, 38.8), boat(10.2, 48.7),
      boat(59, 26.7), boat(86.9, 38.6), boat(91.5, 60.9), boat(91, 66.5, 4.5, 3.5), boat(53.1, 66.4), boat(24, 92.5, 3.4, 3),
      boat(34.3, 90.5, 3.4, 3), boat(68.8, 90.9, 4.5, 3), boat(80, 95),
    ],
    fountains: [fountain(17.45, 30.5, 3), fountain(30.4, 50.4, 2), fountain(59.3, 60.85, 1.5)],
  },
  Roma: {
    boats: [],
    fountains: [
      fountain(64.3, 41, 3.2), fountain(22.7, 28.35, 1.4), fountain(28.6, 24.1, 1.3), fountain(5.2, 11.2, 1.2),
      fountain(15.3, 49.7, 2.5), fountain(11.7, 55.35, 3, false), fountain(8.2, 60.5, 3), fountain(42.9, 47, 1.2),
      fountain(73.8, 80.5, 1.5), fountain(77.3, 80, 1.2), fountain(20.8, 93, 2.3),
    ],
  },
  Napoli: { boats: [boat(89.3, 72.7, 5, 4), boat(96.1, 61.5, 2.5, 4.5)], fountains: [] },
  Civitavecchia: { boats: [boat(46, 80, 3.5, 2.5)], fountains: [fountain(68, 28.9, 4.2)] },
  Palermo: {
    boats: [boat(95.5, 65.5, 2.5, 5), boat(89.5, 90, 3, 6)],
    fountains: [fountain(49.05, 57, 4), fountain(47.9, 32.7, 1.3), fountain(31.3, 82.35, 1.2), fountain(35.5, 77.5, 1.2)],
  },
  Piacenza: { boats: [], fountains: [fountain(41.9, 56.3, 2.7, false), fountain(20.6, 64.8, 2.2), fountain(18.8, 51.7, 1.5), fountain(90, 35.9, 1.4)] },
  Torino: {
    boats: [],
    fountains: [fountain(43.8, 39.8, 2), fountain(50.3, 48.3, 2), fountain(13.9, 53.9, 2), fountain(56, 83.6, 2.3), fountain(86.6, 66.4, 1.8), fountain(31.3, 24.5, 1.2)],
  },
  Milano: { boats: [], fountains: [fountain(24.1, 28, 4)] },
  Pescara: { boats: [boat(65, 61.5, 4, 3), boat(63.4, 72.5, 2.5, 4), boat(75.6, 61, 3, 3)], fountains: [fountain(33, 24.9, 1)] },
  Foggia: {
    boats: [],
    fountains: [
      fountain(54.3, 14.9, 1.75), fountain(23.5, 29.4, 2.7), fountain(72.95, 52, 3.2, false), fountain(73, 59.8, 2.2),
      fountain(85.1, 59.8, 1.8), fountain(75.6, 27.8, 1), fountain(81.3, 19, 1),
    ],
  },
  Cagliari: {
    boats: [boat(5, 66, 2.5, 5), boat(4.5, 79.5, 2.5, 5), boat(10.8, 87.5, 7, 6), boat(67, 92, 2.5, 5), boat(30.9, 81.5, 3.5, 3)],
    fountains: [fountain(88.1, 47.1, 1), fountain(85.4, 50.6, 1), fountain(88.4, 50.2, 1), fountain(91.6, 49.7, 1)],
  },
  Pordenone: { boats: [], fountains: [fountain(49, 48.9, 3.5)] },
  Reggio_Calabria: { boats: [boat(9.5, 88.5, 9, 6), boat(21.5, 90, 2.5, 5), boat(40, 83, 2.5, 5)], fountains: [fountain(73.8, 51.6, 1.6)] },
  'Lega-2': { boats: [], fountains: [fountain(23.9, 11.8, 1.5), fountain(29.1, 21.3, 2)] },
}

/** Animazioni della pittura indicata (es. «/maps/Venezia.webp»). */
export function ambienceForImage(image: string): LocalMapAmbience | undefined {
  const name = image.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '') ?? ''
  return LOCAL_MAP_AMBIENCE[name]
}
