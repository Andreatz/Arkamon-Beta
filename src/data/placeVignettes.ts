import { gameArtUrl } from '@/ui-system/GameArt'
import { interactionPublicTitle } from '@/interactions/types'

/**
 * Illustrazioni dei luoghi e degli oggetti con cui si interagisce senza un NPC (11 dicembre 2026): edicole, musei,
 * biglietterie, la stele dei Draghi… Prendono il posto del ritratto nel riquadro dell'interazione. Gli id
 * `place-*` arrivano con `scripts/assets/import-game-art.mjs` (documento di progetto «Immagini mancanti, lotto 5»):
 * finché un'illustrazione manca resta la medaglia con l'icona a tratto.
 */
export const PLACE_VIGNETTES: Readonly<Record<string, string>> = {
  'Cattedrale': 'place-cattedrale',
  'Cinema': 'place-cinema',
  'Cestino dei rifiuti': 'place-cestino',
  'Edicola': 'place-edicola',
  'Il Corriere della Sera': 'place-edicola',
  'Volantino ufficiale Arkamarket': 'place-volantino-arkamarket',
  'Biblioteca di Roma': 'place-biblioteca',
  'Museo Egizio': 'place-museo-egizio',
  'Stadio di Roma': 'place-stadio-roma',
  'Stadio · Concerto delle BLACKPINK': 'place-stadio-pescara',
  'Stadio · Fuori ai cancelli': 'place-stadio-pescara',
  'Carcere': 'place-carcere',
  'Biglietteria della funivia': 'place-funivia',
  'Biglietteria del traghetto': 'place-traghetto',
  'Cantiere della pista ciclabile': 'place-cantiere',
  'Mondamuori': 'place-libreria-muori',
  'Negozio di vestiti · Moda & Meme': 'place-moda-meme',
  'Casa di Qualche_D_Uno': 'place-porta-blindata',
  'Terminale e appunti del Team Towers': 'place-terminale-towers',
  'Stele della leggenda dei Draghi': 'place-stele-draghi',
  'Il risveglio dei Draghi': 'place-stele-draghi',
  'Ingresso della Lega': 'place-arena-lega',
  'Centro dell’arena': 'place-arena-lega',
  'Teletrasporto verso il Mulinello': 'place-teletrasporto',
  'Teletrasporto verso il Vesuvio': 'place-teletrasporto',
  'Teletrasporto verso l’Etna': 'place-teletrasporto',
  'Verso la seconda parte': 'place-passaggio-grotta',
  'Furto della Bicicletta': 'place-furto',
  'Furto del Monopattino': 'place-furto',
  'Il 500° cliente': 'place-coriandoli',
}

/** URL dell'illustrazione del luogo, se è già nel gioco. */
export function placeVignetteUrl(title: string): string | undefined {
  const id = PLACE_VIGNETTES[interactionPublicTitle(title)]
  return id ? gameArtUrl(id) : undefined
}
