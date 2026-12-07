import type { PokemonIstanza } from '@/types'
import { applicaXP, evolviIstanza, xpGuadagnato } from './battleEngine'
import { teamProgressionLimit } from './teamLevelCap'

/**
 * Esperienza condivisa (7 dicembre 2026, richiesta dell'utente): quando un avversario va KO, l'EXP spetta a
 * tutti gli Arkamon della squadra che lo hanno attaccato, non solo a chi ha dato il colpo finale. Chi ha dato
 * il colpo la riceve già dalla risoluzione dell'attacco; qui la ricevono gli altri partecipanti ancora in piedi,
 * uno dopo l'altro, con la fascia di livelli della squadra aggiornata a ogni salita.
 */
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
