import { applicaXP, LIVELLO_MAX } from './battleEngine'
import type { PokemonIstanza } from '@/types'

export interface PendingEvolution { istanzaId: string; oldSpecieId: number; newSpecieId: number }

/**
 * Vittoria contro un capopalestra (5 dicembre 2026, richiesta dell'utente): ogni Arkamon della squadra sale di
 * un livello, fino al 100; il deposito resta com'è. Chi raggiunge il livello d'evoluzione evolve con la scena
 * dell'evoluzione, come per un livello guadagnato in battaglia. Chi ha già un'evoluzione in attesa sale di
 * livello senza una seconda evoluzione.
 */
export function levelUpTeamAfterGym(team: readonly PokemonIstanza[], alreadyEvolving: ReadonlySet<string> = new Set()): { team: PokemonIstanza[]; evolutions: PendingEvolution[] } {
  const evolutions: PendingEvolution[] = []
  const raised = team.map((pokemon) => {
    if (pokemon.livello >= LIVELLO_MAX) return pokemon
    const result = applicaXP(pokemon, 1)
    if (result.evoluzionePendente && !alreadyEvolving.has(pokemon.istanzaId))
      evolutions.push({ istanzaId: pokemon.istanzaId, oldSpecieId: pokemon.specieId, newSpecieId: result.evoluzionePendente.nuovaSpecieId })
    return result.istanza
  })
  return { team: raised, evolutions }
}
