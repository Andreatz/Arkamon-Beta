import { decodeLocalMap } from './codec'

/**
 * Seconda mappa della Lega (foto del 28 novembre 2026, senza strade fucsia): corridoio
 * 1-2-3-4-8-7-6-5 e ingresso al Punto 9, disegnato dal gioco in cima alla scalinata che sale
 * dalla prima mappa. I Punti 1–4 sono i Superquattro del giocatore 1 (sfidabili solo da lui),
 * i Punti 5–8 quelli del giocatore 2.
 */
export const Lega2 = decodeLocalMap({
  id: 'Lega_2',
  image: '/maps/Lega-2.webp',
  startNode: 'n9',
  nodes:
    '1,38419,80350|2,38419,58436|3,38419,36626|4,38419,15741|5,61581,80350|6,61581,58436|7,61581,36626|'
    + '8,61581,15844|9,50031,90535,,*',
  roads:
    '1,2|2,3|3,4|4,8,43237,15741,50031,17078,56825,15741|8,7|7,6|6,5|9,1,50031,84568,43978,80453|'
    + '9,5,50031,84568,56084,80453',
})
