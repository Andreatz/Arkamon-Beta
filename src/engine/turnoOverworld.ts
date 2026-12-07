import type { StatoTurnoOverworld } from '@/types'

/**
 * Turno sulla mappa: due movimenti oppure un movimento e un'interazione, condivisi
 * fra mappa principale e mappa locale. Prima stavano in `movimento.ts`, insieme alla
 * vecchia mappa a griglia rimossa il 18 novembre 2026.
 */

/** Pallino di un'interazione, per riconoscere le altre interazioni dello stesso pallino nel turno. */
export function puntoInterazione(mapId: string, nodeId: string): string {
  return `${mapId}:${nodeId}`
}

/**
 * Consuma azioni nel turno corrente.
 *   - `'movimento'`: -1 (clamp a 0); lasciato il pallino, le sue interazioni non sono più a portata nel turno.
 *   - `'interazione'`: -1 e segna l'interazione del turno (5 dicembre 2026, richiesta dell'utente: con due
 *     azioni l'interazione ne consuma una sola; la seconda è un movimento oppure, dal 6 dicembre 2026,
 *     un'altra interazione dello stesso pallino). Prima chiudeva il turno.
 *
 * Funzione pura: restituisce un nuovo stato, non muta l'input.
 */
export function consumaAzione(
  stato: StatoTurnoOverworld,
  tipo: 'movimento' | 'interazione',
  punto?: string,
): StatoTurnoOverworld {
  const azioniRimaste = Math.max(0, stato.azioniRimaste - 1)
  const { interazionePunto: _punto, negozioPagato: _negozio, ...resto } = stato
  if (tipo === 'movimento') return { ...resto, azioniRimaste }
  return { ...resto, azioniRimaste, interazioneUsata: true, ...(punto ? { interazionePunto: punto } : {}) }
}

/**
 * Ingresso nell'Arkastore (7 dicembre 2026, richiesta dell'utente): entrare consuma l'azione dell'interazione, poi
 * dentro si compra senza spendere altro. Anche con l'ultima azione il turno resta aperto finché non si esce.
 */
export function apriNegozio(stato: StatoTurnoOverworld, giocatoreId: 1 | 2, punto: string): StatoTurnoOverworld {
  if (stato.giocatoreAttivo === giocatoreId && stato.negozioPagato === punto) return stato
  return { ...consumaAzione({ ...stato, giocatoreAttivo: giocatoreId }, 'interazione', punto), negozioPagato: punto }
}

/** Uscita dall'Arkastore: senza azioni rimaste il turno passa all'altro giocatore. */
export function chiudiNegozio(stato: StatoTurnoOverworld, giocatoreId: 1 | 2): StatoTurnoOverworld {
  if (stato.giocatoreAttivo !== giocatoreId || !stato.negozioPagato) return stato
  const { negozioPagato: _negozio, ...resto } = stato
  return resto.azioniRimaste > 0 ? resto : nuovoTurno(giocatoreId)
}

/**
 * Il giocatore può ancora interagire in questo turno: ha un'azione e non ha già interagito, oppure (6 dicembre 2026,
 * richiesta dell'utente) l'interazione precedente era sullo stesso pallino, così Safari, market e allenatori dello
 * stesso pallino si fanno nel turno senza un passo indietro.
 */
export function puoInteragire(stato: StatoTurnoOverworld, giocatoreId: 1 | 2, punto?: string): boolean {
  return stato.giocatoreAttivo === giocatoreId && stato.azioniRimaste > 0
    && (!stato.interazioneUsata || (!!punto && stato.interazionePunto === punto))
}

/**
 * Turno dopo un'interazione (o un acquisto, o un oggetto usato fuori dalla battaglia): resta l'eventuale
 * movimento o un'altra interazione dello stesso pallino; senza azioni il turno passa all'altro giocatore.
 */
export function turnoDopoInterazione(stato: StatoTurnoOverworld, giocatoreId: 1 | 2, punto?: string): StatoTurnoOverworld {
  const dopo = consumaAzione({ ...stato, giocatoreAttivo: giocatoreId }, 'interazione', punto)
  return dopo.azioniRimaste > 0 ? dopo : nuovoTurno(giocatoreId)
}

/** Inizia un nuovo turno per l'altro giocatore con 2 azioni piene. */
export function nuovoTurno(giocatoreCorrente: 1 | 2): StatoTurnoOverworld {
  return {
    giocatoreAttivo: giocatoreCorrente === 1 ? 2 : 1,
    azioniRimaste: 2,
  }
}
