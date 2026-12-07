/**
 * Contenuti del documento INTERAZIONI.pdf (1° dicembre 2026), caricati a parte rispetto all'avvio.
 * Le interazioni sono generate da `scripts/data/interazioni-documento/build.py` (schedatura in
 * `spec.py`, con i numeri dei pallini delle foto): non modificare a mano il JSON.
 */
import { DOCUMENT_RESET_BELOW } from './documentReset'
import type { DocumentContent } from './builtInCatalog'
import { BUILT_IN_INTERACTIONS, BUILT_IN_ROAD_BLOCKS } from './builtInCatalog'
import { MAIN_MAP_BLOCK_ID, type InteractionDefinition, type RoadBlockDefinition } from './types'
import data from './documentInteractions.json'
import documentChanges from './documentUpdates.json'

/**
 * Revisione 3 (1° dicembre 2026): meccanismi mancanti (sfide fra i giocatori, monete degli allenatori tirchi,
 * furto a Foggia, gara delle Fusioni, Teletrasporto, Gran Recap). Le voci cambiate si aggiornano nei
 * cataloghi salvati solo se identiche alla revisione 2.
 */
export const DOCUMENT_REVISION = 11
// Revisione 4 (3 dicembre 2026, decisione dell'utente): nei Percorsi 1, 2, 6, 7, 9 e 13 non si incontrano più i personaggi senza nome.
// Revisione 5 (4 dicembre 2026, decisione dell'utente): i sei «scappati di casa» sono individui (Zeccarossa, Six, Juddepi, Ggino,
// Vincent, Aut); allo Stadio di Pescara compaiono I Fan, The Man, W4kk0 e il Bagarino sospetto.
// Revisione 6 (4 dicembre 2026, decisione dell'utente): tutte le interazioni salvate si tolgono e si ricreano dai contenuti
// del gioco, ognuna sul suo pallino (`reset`). Le modifiche della regia precedenti si perdono.
// Revisione 7 (4 dicembre 2026, decisione dell'utente): il Superquattro Brenda si chiama FedeAsc (Database e indizi della Via Vittoria).
// Revisione 8 (5 dicembre 2026, decisioni dell'utente): Poggio esce una volta sola dalla prima palestra e dà 10 Sacchettini a ciascun giocatore;
// il passante snob di Milano ha una battuta per il giocatore 1 (Maggi) e una per il giocatore 2 (Melia) su entrambi i pallini.
// Revisione 9 (5 dicembre 2026, decisione dell'utente): il capopalestra di Milano Dimi si chiama Dimitri.
// Revisione 10 (6 dicembre 2026, richiesta dell'utente): a Pordenone, pallino 9, la mamma dà 1.000 monete a ciascun giocatore (una volta sola).
// Revisione 11: Casa di Asso condivisa e prova Affare o Fuffa per la consegna dei volantini.

const changes = documentChanges as { updates: { before: InteractionDefinition; after: InteractionDefinition }[]; removals: InteractionDefinition[] }

const interactions = data as InteractionDefinition[]

const BENIAMINO = 'doc-reggiocalabria-beniamino'

const roadBlocks: RoadBlockDefinition[] = [
  // «Le uscite 22–20 sono sbarrate» finché il sindaco non confessa: il Punto 22 è `n1`; il 20 è l'ingresso della mappa.
  { id: 'doc-reggio-uscita-sbarrata', mapId: 'ReggioCalabria', title: 'Uscita sbarrata', enabled: true,
    message: 'Le pattuglie hanno sigillato la città: nessuno esce fino a nuovo ordine.', roads: [], nodes: ['n1'],
    unlock: { league: false, gymIds: [], completedInteractions: [BENIAMINO] } },
  // Il posto di blocco sul Percorso 9 lascia entrare nell'Etna solo con le divise del Team Towers.
  { id: 'doc-etna-posto-di-blocco', mapId: MAIN_MAP_BLOCK_ID, title: 'Posto di blocco verso l’Etna', enabled: true,
    message: '«Alt! Questa strada verso l’Etna è inaccessibile per forte attività vulcanica!» Servono le divise del Team Towers.',
    roads: [['Percorso_9', 'Nascondiglio_Team_Towers']], nodes: [], unlock: { league: false, gymIds: [], completedInteractions: [BENIAMINO] } },
]

/** La postazione del codice richiede le quattro coppie di luogotenenti (N, I, P, O). */
const postazione = BUILT_IN_INTERACTIONS.find((entry) => entry.id === 'nascondiglio-postazione-codice')!
const lieutenants = ['ingiustamente', 'bluedryze', 'bradipop', 'tabernacolo', 'sara', 'marta', 'elena', 'concetto']
  .map((slug) => `doc-nascondiglio-team-towers-${slug}`)

export const DOCUMENT_CONTENT: DocumentContent = {
  revision: DOCUMENT_REVISION,
  reset: { below: DOCUMENT_RESET_BELOW, fresh: () => ({ interactions: structuredClone([...BUILT_IN_INTERACTIONS]), roadBlocks: structuredClone([...BUILT_IN_ROAD_BLOCKS]) }) },
  interactions,
  roadBlocks,
  removals: changes.removals,
  updates: [...changes.updates, {
    before: postazione,
    after: { ...postazione, scope: 'shared', dialogue: 'Il tastierino accetta il codice alfanumerico raccolto dai luogotenenti: N, I, P, O. Le porte del quartier generale si aprono.',
      requirements: { ...postazione.requirements, completedInteractions: lieutenants } },
  }],
}


