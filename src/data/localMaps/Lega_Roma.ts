import { decodeLocalMap } from './codec'

/**
 * Prima mappa della Lega di Roma (pittura `Lega-1`, 8 dicembre 2026, richiesta dell'utente «la Lega dovrebbe avere le mappe»):
 * l'ingresso in basso, disegnato dal gioco, e l'arena con il pallino dipinto al centro. Dall'arena si entra nella Lega; le otto sale
 * dei Superquattro (pittura `Lega-2`, `Lega_2.ts`) sono la mappa della schermata della Lega.
 */
export const LegaRoma = decodeLocalMap({
  id: 'Lega_Roma',
  image: '/maps/Lega-1.webp',
  startNode: 'n1',
  nodes: '1,50031,91500,,*|2,50000,34630',
  roads: '1,2,49853,90980,49853,88497,50074,87974,49926,81830',
})
