import { getPokemon } from '@/data'
import type { PokemonIstanza, StatoAlterato, StatoGiocatore } from '@/types'
import { calcolaHPMax, LIVELLO_MAX } from './battleEngine'
import { BOX_COUNT, SLOT_PER_BOX, chiaveDeposito } from './deposito'

/**
 * God Mode (5 dicembre 2026, richiesta dell'utente): la regia cambia a piacere monete, oggetti, Arkamon,
 * livelli, HP, status e medaglie dei giocatori. Funzioni pure: lo store salva il risultato.
 * Le regole del gioco (fascia di livelli, cap del deposito) non si applicano: decide la regia.
 */

export const GOD_MODE_MAX_COINS = 99_999_999
export const GOD_MODE_LEVEL_MIN = 5
export const GOD_MODE_LEVEL_MAX = LIVELLO_MAX

const integer = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)))

export function godModeCoins(value: number): number {
  return integer(value, 0, GOD_MODE_MAX_COINS)
}

/** Cambia il livello: chi era a HP pieni resta a HP pieni, gli altri restano entro il nuovo massimo. */
export function godModeLevel(pokemon: PokemonIstanza, level: number): PokemonIstanza {
  const livello = integer(level, GOD_MODE_LEVEL_MIN, GOD_MODE_LEVEL_MAX)
  const wasFull = pokemon.hp >= calcolaHPMax(pokemon)
  const next = { ...pokemon, livello, xp: 0 }
  const max = calcolaHPMax(next)
  return { ...next, hp: wasFull ? max : Math.min(pokemon.hp, max) }
}

/** Cambia la specie: il nome segue la specie se non era un soprannome. */
export function godModeSpecies(pokemon: PokemonIstanza, speciesId: number): PokemonIstanza {
  const species = getPokemon(speciesId)
  const previous = getPokemon(pokemon.specieId)
  if (!species) return pokemon
  const wasFull = pokemon.hp >= calcolaHPMax(pokemon)
  const nome = !previous || pokemon.nome === previous.nome ? species.nome : pokemon.nome
  const next = { ...pokemon, specieId: species.id, nome }
  const max = calcolaHPMax(next)
  return { ...next, hp: wasFull ? max : Math.min(pokemon.hp, max) }
}

export function godModeHp(pokemon: PokemonIstanza, hp: number): PokemonIstanza {
  return { ...pokemon, hp: integer(hp, 0, calcolaHPMax(pokemon)) }
}

export function godModeStatus(pokemon: PokemonIstanza, status: StatoAlterato | null): PokemonIstanza {
  if (!status) {
    const { stato: _removed, ...rest } = pokemon
    return rest
  }
  // Durate dei nuovi status come in battaglia: sonno di tre turni, gli altri finché non si curano.
  return { ...pokemon, stato: { tipo: status, turniRimanenti: status === 'Addormentato' ? 3 : -1, ...(status === 'Avvelenato' ? { turniTrascorsi: 0 } : {}) } }
}

export function godModeName(pokemon: PokemonIstanza, name: string): PokemonIstanza {
  const nome = name.trim().slice(0, 24)
  return nome ? { ...pokemon, nome } : pokemon
}

/** HP pieni e nessuno status. */
export function godModeHeal(pokemon: PokemonIstanza): PokemonIstanza {
  return godModeStatus({ ...pokemon, hp: calcolaHPMax(pokemon) }, null)
}

/** Primo posto libero del deposito, o null se è pieno. */
export function firstFreeDepositSlot(deposit: Readonly<Record<string, PokemonIstanza>>): string | null {
  for (let box = 1; box <= BOX_COUNT; box += 1) {
    for (let slot = 1; slot <= SLOT_PER_BOX; slot += 1) {
      const key = chiaveDeposito(box, slot)
      if (!deposit[key]) return key
    }
  }
  return null
}

type Roster = Pick<StatoGiocatore, 'squadra' | 'deposito'>

/** Aggiunge un Arkamon: in squadra se c'è posto (o se richiesto), altrimenti nel deposito. */
export function godModeAdd<T extends Roster>(player: T, pokemon: PokemonIstanza, where: 'squadra' | 'deposito'): T | null {
  if (where === 'squadra' && player.squadra.length < 6) return { ...player, squadra: [...player.squadra, pokemon] }
  const key = firstFreeDepositSlot(player.deposito)
  return key ? { ...player, deposito: { ...player.deposito, [key]: pokemon } } : null
}

export function godModeRemove<T extends Roster>(player: T, instanceId: string): T {
  return {
    ...player,
    squadra: player.squadra.filter((pokemon) => pokemon.istanzaId !== instanceId),
    deposito: Object.fromEntries(Object.entries(player.deposito).filter(([, pokemon]) => pokemon.istanzaId !== instanceId)),
  }
}

/** Sostituisce un Arkamon ovunque si trovi (squadra o deposito). */
export function godModeReplace<T extends Roster>(player: T, pokemon: PokemonIstanza): T {
  return {
    ...player,
    squadra: player.squadra.map((entry) => entry.istanzaId === pokemon.istanzaId ? pokemon : entry),
    deposito: Object.fromEntries(Object.entries(player.deposito).map(([key, entry]) => [key, entry.istanzaId === pokemon.istanzaId ? pokemon : entry])),
  }
}

/** Sposta un Arkamon fra squadra e deposito. La squadra non scende sotto un Arkamon né supera i sei. */
export function godModeMove<T extends Roster>(player: T, instanceId: string): T | null {
  const inTeam = player.squadra.find((pokemon) => pokemon.istanzaId === instanceId)
  if (inTeam) {
    if (player.squadra.length <= 1) return null
    const key = firstFreeDepositSlot(player.deposito)
    if (!key) return null
    return { ...player, squadra: player.squadra.filter((pokemon) => pokemon !== inTeam), deposito: { ...player.deposito, [key]: inTeam } }
  }
  const entry = Object.entries(player.deposito).find(([, pokemon]) => pokemon.istanzaId === instanceId)
  if (!entry || player.squadra.length >= 6) return null
  const deposito = { ...player.deposito }
  delete deposito[entry[0]]
  return { ...player, squadra: [...player.squadra, entry[1]], deposito }
}
