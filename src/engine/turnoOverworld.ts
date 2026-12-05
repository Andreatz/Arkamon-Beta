import type { StatoTurnoOverworld } from '@/types'

/**
 * Turno sulla mappa: due movimenti oppure un movimento e un'interazione, condivisi
 * fra mappa principale e mappa locale. Prima stavano in `movimento.ts`, insieme alla
 * vecchia mappa a griglia rimossa il 18 novembre 2026.
 */

/**
 * Consuma azioni nel turno corrente.
 *   - `'movimento'`: -1 (clamp a 0)
 *   - `'interazione'`: -1 e segna l'interazione del turno (5 dicembre 2026, richiesta dell'utente: con due
 *     azioni l'interazione ne consuma una sola; la seconda può essere solo un movimento). Prima chiudeva il turno.
 *
 * Funzione pura: restituisce un nuovo stato, non muta l'input.
 */
export function consumaAzione(
  stato: StatoTurnoOverworld,
  tipo: 'movimento' | 'interazione'
): StatoTurnoOverworld {
  const azioniRimaste = Math.max(0, stato.azioniRimaste - 1)
  return tipo === 'interazione' ? { ...stato, azioniRimaste, interazioneUsata: true } : { ...stato, azioniRimaste }
}

/** Il giocatore può ancora interagire in questo turno: ha un'azione e non ha già interagito. */
export function puoInteragire(stato: StatoTurnoOverworld, giocatoreId: 1 | 2): boolean {
  return stato.giocatoreAttivo === giocatoreId && stato.azioniRimaste > 0 && !stato.interazioneUsata
}

/**
 * Turno dopo un'interazione (o un acquisto, o un oggetto usato fuori dalla battaglia): resta l'eventuale
 * movimento; senza azioni il turno passa all'altro giocatore, come prima.
 */
export function turnoDopoInterazione(stato: StatoTurnoOverworld, giocatoreId: 1 | 2): StatoTurnoOverworld {
  const dopo = consumaAzione({ ...stato, giocatoreAttivo: giocatoreId }, 'interazione')
  return dopo.azioniRimaste > 0 ? dopo : nuovoTurno(giocatoreId)
}

/** Inizia un nuovo turno per l'altro giocatore con 2 azioni piene. */
export function nuovoTurno(giocatoreCorrente: 1 | 2): StatoTurnoOverworld {
  return {
    giocatoreAttivo: giocatoreCorrente === 1 ? 2 : 1,
    azioniRimaste: 2,
  }
}
