import type { PokemonIstanza } from '@/types'
import { applicaXP, evolviIstanza, xpGuadagnato } from './battleEngine'
import { teamProgressionLimit } from './teamLevelCap'

/**
 * Esperienza condivisa (7 dicembre 2026, richieste dell'utente): quando un avversario va KO l'EXP spetta agli
 * ultimi due Arkamon della squadra che lo hanno attaccato, anche se non hanno dato il colpo finale (sera del
 * 7 dicembre: non più a tutti quelli che lo hanno attaccato). Chi ha dato il colpo la riceve già dalla
 * risoluzione dell'attacco; qui la ricevono gli altri partecipanti ancora in piedi, con la fascia di livelli
 * della squadra aggiornata a ogni salita.
 */
export const MAX_ARKAMON_CON_EXP = 2

/** Registra un attacco: l'attaccante passa in fondo all'elenco (dal meno al più recente), senza doppioni. */
export function registraAttaccante(attaccanti: readonly string[], istanzaId: string): string[] {
  return [...attaccanti.filter((id) => id !== istanzaId), istanzaId]
}

/** Gli ultimi due Arkamon diversi che hanno attaccato l'avversario, dal più recente. */
export function ultimiAttaccanti(attaccanti: readonly string[]): string[] {
  return attaccanti.slice(-MAX_ARKAMON_CON_EXP).reverse()
}
export interface SharedExperienceGain {
  prima: PokemonIstanza
  dopo: PokemonIstanza
  livelliGuadagnati: number
  evoluta: boolean
}

export function condividiEsperienza(
  squadra: readonly PokemonIstanza[],
  partecipanti: Iterable<string>,
  esclusoId: string,
  sconfitto: PokemonIstanza,
): { squadra: PokemonIstanza[]; guadagni: SharedExperienceGain[] } {
  let current = [...squadra]
  const guadagni: SharedExperienceGain[] = []
  for (const id of new Set(partecipanti)) {
    if (id === esclusoId) continue
    const prima = current.find((pokemon) => pokemon.istanzaId === id)
    if (!prima || prima.hp <= 0) continue
    const progressione = applicaXP(prima, xpGuadagnato(sconfitto), teamProgressionLimit(current, id))
    if (!progressione.livelliGuadagnati) continue
    const dopo = progressione.evoluzionePendente ? evolviIstanza(progressione.istanza, progressione.evoluzionePendente.nuovaSpecieId) : progressione.istanza
    current = current.map((pokemon) => pokemon.istanzaId === id ? dopo : pokemon)
    guadagni.push({ prima, dopo, livelliGuadagnati: progressione.livelliGuadagnati, evoluta: dopo.specieId !== prima.specieId })
  }
  return { squadra: current, guadagni }
}
