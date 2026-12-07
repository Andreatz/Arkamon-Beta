import { assetUrl } from '@/utils/assetUrl'

/**
 * Mapping: nome del luogo (chiave dei MAPPE) → path del background asset.
 * I file vivono in public/backgrounds/. I path nelle costanti sotto sono relativi
 * alla root del dominio; `getBackground()` e gli `export` finali li passano per
 * `assetUrl()` per rispettare la `base` di Vite (`/` in dev, `/Arkamon-Beta/` su GH Pages).
 */
const MAP_BG: Record<string, string> = {
  // Città principali
  Venezia: '/backgrounds/venezia.png',
  Piacenza: '/backgrounds/padova.png', // Piacenza non disponibile → padova come fallback tematico nord
  Milano: '/backgrounds/milano.jpg',
  Torino: '/backgrounds/torino.png',
  Grosseto: '/backgrounds/grosseto.png',
  Civitavecchia: '/backgrounds/civitavecchia.png',
  Cagliari: '/backgrounds/cagliari.png',
  Palermo: '/backgrounds/palermo.png',
  ReggioCalabria: '/backgrounds/reggio_calabria.png',
  Foggia: '/backgrounds/foggia.png',
  Napoli: '/backgrounds/napoli.png',
  Percorso_13: '/backgrounds/molise.png',
  Pescara: '/backgrounds/pescara.png',
  Roma: '/backgrounds/roma.png',

  // Percorsi
  Percorso_1: '/backgrounds/route_1.jpg',
  Percorso_2: '/backgrounds/route_2.jpg',
  Percorso_3: '/backgrounds/route_3.jpg',
  Percorso_4: '/backgrounds/route_4.png',
  Percorso_5: '/backgrounds/route_5.png',
  Percorso_6: '/backgrounds/route_6.jpg',
  Percorso_7: '/backgrounds/route_7.jpg',
  Percorso_8: '/backgrounds/route_8.jpg',
  Percorso_9: '/backgrounds/route_9.png',
  Percorso_10: '/backgrounds/route_10.png',
  Percorso_11: '/backgrounds/route_11.png',
  Percorso_12: '/backgrounds/route_12.png',
  Percorso_14: '/backgrounds/route_13.jpg',
  Percorso_15: '/backgrounds/route_14.jpg',
}

/** Luogo d'origine dei luoghi nascosti (come in `secretLocation.ts`). */
const HIDDEN_ORIGINS: Record<string, string> = {
  Lega_Roma: 'Roma', Leggendario_Percorso_3: 'Percorso_3', Nascondiglio_Team_Towers: 'Percorso_9',
  Leggendario_Percorso_11: 'Percorso_11', Leggendario_Percorso_12: 'Percorso_12', Via_Vittoria_3: 'Percorso_15',
}

/** Background di battaglia di default (foresta). */
export const BATTLE_BG_DEFAULT = assetUrl('/backgrounds/battle_forest.jpg')

/** Background della scena Laboratorio. */
export const LABORATORY_BG = assetUrl('/backgrounds/laboratory.png')

/** Background della scena Deposito. */
export const DEPOSIT_BG = assetUrl('/backgrounds/deposito.png')

/** Background della scena Evoluzione. */
export const EVOLUTION_BG = assetUrl('/backgrounds/evolution.png')

/** Restituisce il background per il luogo, o null se non mappato. */
export function getBackground(nomeLuogo: string): string | null {
  // 7 dicembre 2026: i luoghi nascosti senza sfondo proprio usano quello del luogo da cui si entra (Nascondiglio →
  // Percorso 9), non la foresta generica.
  const raw = MAP_BG[nomeLuogo] ?? MAP_BG[HIDDEN_ORIGINS[nomeLuogo] ?? '']
  return raw ? assetUrl(raw) : null
}
