/**
 * Luogo del Database (allenatori e cespugli) a cui appartiene una mappa dipinta (1° dicembre 2026).
 * Di norma coincide con la mappa; la seconda parte del Percorso 15 e il Nascondiglio dell'Etna usano
 * i dati del Database dei luoghi «Percorso 15» e «Nascondiglio».
 */
const CONTENT_PLACES: Readonly<Record<string, string>> = {
  Via_Vittoria_3: 'Percorso_15',
  Nascondiglio_Team_Towers: 'Nascondiglio',
  // 9 dicembre 2026: i Superquattro e il Campione del Database (luogo «Lega») stanno nelle Sale della Lega.
  Lega_2: 'Lega',
}

export function contentPlaceOf(mapId: string): string {
  return CONTENT_PLACES[mapId] ?? mapId
}
