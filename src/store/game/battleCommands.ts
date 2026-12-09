import { isRouteLocation } from '@/data/routeLocation'
import { recordGymLoss } from '@/engine/gymAttempts'
import { getAllenatore, getPokemon } from '@/data'
import { calcolaHPMax, calcolaVariazioneMonete, clearStoredExperience, stessaLineaEvolutiva, type EsitoBattaglia, type TipoAvversario } from '@/engine/battleEngine'
import { isTeamWithinLevelCap, teamCapMessage, teamLevelRange, TEAM_LEVEL_GAP } from '@/engine/teamLevelCap'
import { finalizeConfiguredBattle, resolveAutomaticInteractions, type InteractionNotice } from '@/interactions/runtime'
import { useInteractionStore } from '@/interactions/interactionStore'
import { applicaFusioniAxolux, messaggioFusione } from '@/engine/fusion'
import { levelUpTeamAfterGym } from '@/engine/gymVictory'
import { hasWonLeague, leagueTrainerIds } from '@/engine/leagueVictory'
import { OPENING_DUEL_ID, OPENING_DUEL_LEVEL, OPENING_DUEL_PROFESSOR, professorAfterDuel, raiseToOpeningLevel } from '@/interactions/openingDuel'
import { recordArkadex } from '@/arkadex/arkadexModel'
import type { GameState } from '../gameStore'
import type { NavigazioneScena, PokemonIstanza, StatoBattaglia, StatoGiocatore } from '@/types'
import { commandApplied, commandFailure, type GameCommandResult } from './commandPolicy'

export function clearBattleExperience(battle: StatoBattaglia): StatoBattaglia {
  return { ...battle, pokemonA: clearStoredExperience(battle.pokemonA), pokemonB: clearStoredExperience(battle.pokemonB),
    ...(battle.squadraA ? { squadraA: battle.squadraA.map(clearStoredExperience) } : {}),
    ...(battle.squadraB ? { squadraB: battle.squadraB.map(clearStoredExperience) } : {}),
  }
}

/** Legacy route/grid callers omit the roster. Canonicalize the active copy
 * against the complete supplied/owned squad, preserving every reserve and KO.
 */
export function prepareBattleEntry(battle: StatoBattaglia, player: StatoGiocatore): { result: GameCommandResult; battle?: StatoBattaglia } {
  const team = battle.squadraA ?? player.squadra
  const lead = team.find((pokemon) => pokemon.istanzaId === battle.pokemonA.istanzaId)
  if (!lead || !getPokemon(lead.specieId) || !Number.isInteger(lead.livello) || lead.livello < 5 || lead.livello > 100
    || !Number.isFinite(lead.hp) || lead.hp <= 0 || lead.hp > calcolaHPMax(lead))
    return { result: commandFailure('invalid-battle', 'Scegli un Arkamon vivo e valido della squadra per iniziare la battaglia.') }
  if (!isTeamWithinLevelCap(team)) return { result: commandFailure('team-level-cap', teamCapMessage(team)) }
  return { result: commandApplied('La battaglia ha inizio.'),
    battle: clearBattleExperience({ ...battle, pokemonA: lead, squadraA: team, hpMaxA: calcolaHPMax(lead) }) }
}

/** One post-battle status rule for every squad/deposit and both players.
 * Full healing affects squad HP; boxed HP and paralysis survival keep their
 * historical contract. No XP is introduced or consumed by cleanup.
 */
export function cleanupBattlePlayer(player: StatoGiocatore, fullHeal: boolean): StatoGiocatore {
  const clean = (current: PokemonIstanza, team: boolean): PokemonIstanza => {
    // L'immunità da status vale solo nella battaglia in cui è stata ottenuta.
    const { immunitaStati: _immunity, ...pokemon } = current
    if (team && !getPokemon(pokemon.specieId)) return pokemon
    if (!fullHeal && pokemon.stato?.tipo === 'Paralizzato') return pokemon
    const { stato: _status, ...withoutStatus } = pokemon
    return fullHeal && team ? { ...withoutStatus, hp: calcolaHPMax(withoutStatus) } : withoutStatus
  }
  return { ...player, squadra: player.squadra.map(pokemon => clean(pokemon, true)),
    deposito: Object.fromEntries(Object.entries(player.deposito).map(([slot, pokemon]) => [slot, clean(pokemon, false)])) }
}

/** Shared by the legacy reward action and the complete campaign conclusion. */
export function npcBattleReward(player: StatoGiocatore, battle: StatoBattaglia, outcome: EsitoBattaglia): StatoGiocatore {
  if (battle.leagueBattle || battle.allenatoreId === undefined || battle.tipo === 'Selvatico' || battle.ricompenseApplicate) return player
  const trainer = getAllenatore(battle.allenatoreId)
  const type: TipoAvversario = trainer?.tipo === 'Capopalestra' ? 'Capopalestra' : trainer?.tipo === 'PVP' ? 'PVP' : 'NPC'
  const defeated = new Set(player.allenatoriSconfitti)
  if (outcome === 'vittoria') defeated.add(battle.allenatoreId)
  // 6 dicembre 2026: una sconfitta contro un capopalestra consuma uno dei due tentativi per la medaglia.
  const counted = outcome === 'sconfitta' ? recordGymLoss(player, battle.allenatoreId) : player
  return { ...counted, monete: Math.max(0, player.monete + calcolaVariazioneMonete(outcome, type, trainer ?? undefined)), allenatoriSconfitti: defeated }
}

/** Only a durable ended checkpoint can settle a campaign battle. The complete
 * roster is validated before any reward, cleanup or navigation is published.
 * Captures have already been committed by their own command and stay owned.
 */
export function resolveBattleConclusion(state: GameState, outcome: EsitoBattaglia): { result: GameCommandResult; patch?: Partial<GameState> } {
  const battle = state.battaglia
  if (state.challengeContext) return { result: commandFailure('challenge-active', 'Concludi la sfida con il suo comando dedicato.') }
  if (!battle || battle.leagueBattle || state.scenaCorrente.scena !== 'battaglia'
    || battle.checkpoint?.phase !== 'ended' || battle.checkpoint.outcome !== outcome)
    return { result: commandFailure('invalid-battle', 'Attendi che l’esito della battaglia sia salvato prima di proseguire.') }

  const playerId = state.giocatoreAttivo, key = playerId === 1 ? 'giocatore1' : 'giocatore2', player = state[key]
  const settled = battle.squadraA ?? [battle.pokemonA]
  const ids = new Set(settled.map(pokemon => pokemon.istanzaId))
  const owned = new Map(player.squadra.map(pokemon => [pokemon.istanzaId, pokemon]))
  if (!settled.length || settled.length > 6 || ids.size !== settled.length || owned.size !== player.squadra.length
    || settled.some(pokemon => !owned.has(pokemon.istanzaId)) || !ids.has(battle.pokemonA.istanzaId))
    return { result: commandFailure('invalid-battle', 'La squadra del risultato non coincide con quella della campagna. Il checkpoint resta intatto.') }
  // Dal 5 dicembre 2026 l'evoluzione avviene in battaglia: la specie può essere un'evoluzione di quella di partenza.
  if (settled.some(pokemon => !getPokemon(pokemon.specieId) || !stessaLineaEvolutiva(owned.get(pokemon.istanzaId)!.specieId, pokemon.specieId)
    || !Number.isSafeInteger(pokemon.livello) || pokemon.livello < 5 || pokemon.livello > 100
    || !Number.isFinite(pokemon.hp) || pokemon.hp < 0 || pokemon.hp > calcolaHPMax(pokemon)))
    return { result: commandFailure('invalid-battle', 'La squadra non contiene un risultato valido. Il checkpoint resta intatto.') }

  const finalById = new Map(settled.map(pokemon => [pokemon.istanzaId, clearStoredExperience(pokemon)]))
  const team = player.squadra.map(pokemon => finalById.get(pokemon.istanzaId) ?? pokemon)
  // Keep the existing non-worsening policy for historical out-of-cap saves.
  // Every newly entered battle already has a gap at most five.
  if (teamLevelRange(team).gap > Math.max(TEAM_LEVEL_GAP, teamLevelRange(player.squadra).gap))
    return { result: commandFailure('team-level-cap', teamCapMessage(team)) }
  const battleEvolutions = battle.checkpoint.evolutions
  if (new Set(battleEvolutions.map(evolution => evolution.istanzaId)).size !== battleEvolutions.length
    || battleEvolutions.some(evolution => !ids.has(evolution.istanzaId)
      || finalById.get(evolution.istanzaId)!.specieId !== evolution.oldSpecieId || !getPokemon(evolution.newSpecieId)))
    return { result: commandFailure('invalid-battle', 'Le evoluzioni del risultato non coincidono con la squadra. Il checkpoint resta intatto.') }

  // 5 dicembre 2026: la prima vittoria contro un capopalestra fa salire di un livello tutta la squadra.
  const gym = outcome === 'vittoria' && battle.allenatoreId !== undefined && !battle.ricompenseApplicate
    && getAllenatore(battle.allenatoreId)?.tipo === 'Capopalestra' && !player.allenatoriSconfitti.has(battle.allenatoreId)
    ? levelUpTeamAfterGym(team, new Set(battleEvolutions.map(evolution => evolution.istanzaId))) : null
  const evolutions = [...battleEvolutions, ...(gym?.evolutions ?? [])]
  const rewarded = npcBattleReward({ ...player, squadra: gym?.team ?? team }, battle, outcome)
  // Prima sfida di Pordenone (5 dicembre 2026): comunque finisca, entrambi gli Arkamon salgono al livello 6.
  const openingDuel = !!battle.duello && state.interactionProgress.pendingBattle?.interactionId === OPENING_DUEL_ID
  // 1° dicembre 2026: anche gli eventi «dopo una vittoria» sul pallino della battaglia (furto del mezzo a Foggia).
  const { notices, ...final } = finalizeConfiguredBattle({ ...state, [key]: rewarded }, useInteractionStore.getState().interactions)
  const location = battle.luogoRitorno || 'mappa-principale'
  const destination: NavigazioneScena = evolutions.length
    ? { scena: 'evoluzione', payload: { evoluzioni: evolutions, luogoRitorno: location, giocatoreId: playerId } }
    // 7 dicembre 2026: anche i luoghi nascosti (Nascondiglio, Via Vittoria, Lega) tornano alla scena del percorso;
    // con la scena della città il ritorno dopo Ingiustamente veniva rifiutato come «luogo non disponibile».
    : isRouteLocation(location) ? { scena: 'percorso', payload: { luogo: location } }
    : location !== 'mappa-principale' ? { scena: 'citta', payload: { luogo: location } } : { scena: 'mappa-principale' }
  const players = {
    // 21 novembre 2026: a fine battaglia la squadra che ha combattuto torna a HP pieni e senza status.
    giocatore1: cleanupBattlePlayer(final.giocatore1 ?? (playerId === 1 ? rewarded : state.giocatore1), playerId === 1),
    giocatore2: cleanupBattlePlayer(final.giocatore2 ?? (playerId === 2 ? rewarded : state.giocatore2), playerId === 2),
  }
  // Fusione di Axolux sul roster definitivo, nello stesso salvataggio del risultato. Chi ha
  // un'evoluzione in attesa resta com'è: la scena dell'evoluzione lo cerca con la specie di prima.
  const fusion = applicaFusioniAxolux(players[key], Math.random, new Set(evolutions.map(evolution => evolution.istanzaId)))
  let arkadex = state.arkadex
  for (const entry of fusion.fusioni) arkadex = recordArkadex(arkadex, playerId, entry.dopo.specieId, true)
  // Una Fusione ottenuta conta come cattura per gli eventi «alla cattura» (la gara del Prof).
  let fusionEvents: { patch: Partial<GameState>; notices: InteractionNotice[] } = { patch: {}, notices: [] }
  for (const entry of fusion.fusioni) {
    const base = { ...state, ...final, ...players, [key]: fusion.giocatore, ...fusionEvents.patch, battaglia: null } as GameState
    const next = resolveAutomaticInteractions(base, useInteractionStore.getState().interactions, playerId, { trigger: 'capture', speciesId: entry.dopo.specieId })
    fusionEvents = { patch: { ...fusionEvents.patch, ...next.patch } as Partial<GameState>, notices: [...fusionEvents.notices, ...next.notices] }
  }
  // Lega come mappa normale (9 dicembre 2026): chi batte l'ultimo dei suoi Superquattro vince la Lega; il Campione è facoltativo.
  const champion = { ...players, [key]: fusion.giocatore, ...fusionEvents.patch }[key] as StatoGiocatore
  const leagueWon = outcome === 'vittoria' && battle.allenatoreId !== undefined && leagueTrainerIds(playerId).includes(battle.allenatoreId)
    && state.league.players[playerId].status !== 'completed' && hasWonLeague(champion, playerId)
  const league = leagueWon ? {
    ...state.league,
    players: { ...state.league.players, [playerId]: { ...state.league.players[playerId], status: 'completed' as const, nextStage: 4, completedStages: [0, 1, 2, 3], stageCompleted: true } },
    winner: state.league.winner ?? { playerId, name: champion.nome, team: champion.squadra.map((pokemon) => ({ ...pokemon })), runId: `lega-mappa-${playerId}`, completedAt: new Date().toISOString() },
  } : null
  const allNotices = [...(notices ?? []), ...fusionEvents.notices,
    ...(league ? [{ playerId, title: 'Campione della Lega', kicker: 'Sale della Lega',
      message: league.winner.playerId === playerId
        ? `${champion.nome} ha battuto i suoi quattro Superquattro e vince la Lega! In cima alle sale il Campione aspetta: la sfida è facoltativa.`
        : `${champion.nome} ha battuto i suoi quattro Superquattro. In cima alle sale il Campione aspetta: la sfida è facoltativa.` }] : []),
    // Prof. Arkamon dopo la prima sfida (5 dicembre 2026): gli Appunti sugli Arkamon e la vacanza.
    ...(openingDuel ? [{ playerId: 1 as const, ...OPENING_DUEL_PROFESSOR, kicker: 'Laboratorio di Pordenone', message: professorAfterDuel() }] : [])]
  const settledPlayers = { ...players, [key]: fusion.giocatore, ...fusionEvents.patch } as Pick<GameState, 'giocatore1' | 'giocatore2'>
  const opening = openingDuel ? {
    giocatore1: raiseToOpeningLevel(settledPlayers.giocatore1), giocatore2: raiseToOpeningLevel(settledPlayers.giocatore2),
    // Dopo la sfida si resta a Pordenone: riparte il giocatore 1 con il turno intero.
    giocatoreAttivo: 1 as const, turnoOverworld: { giocatoreAttivo: 1 as const, azioniRimaste: 2 },
  } : {}
  const message = [fusion.fusioni.length ? `Risultato della battaglia salvato. ${fusion.fusioni.map(messaggioFusione).join(' ')}` : 'Risultato della battaglia salvato.',
    openingDuel ? `Gli Arkamon di entrambi salgono al livello ${OPENING_DUEL_LEVEL}.` : '',
    gym ? 'Vittoria in palestra: tutta la squadra sale di un livello.' : ''].filter(Boolean).join(' ')
  return { result: commandApplied(message), patch: {
    ...final, battaglia: null,
    ...players, [key]: fusion.giocatore, ...fusionEvents.patch, ...opening,
    ...(league ? { league } : {}),
    ...(fusion.fusioni.length ? { arkadex, avvisoFusione: fusion.fusioni.map(entry => ({ playerId, ...entry, messaggio: messaggioFusione(entry) })) } : {}),
    ...(allNotices.length ? { avvisoInterazione: [...(state.avvisoInterazione ?? []), ...allNotices] } : {}),
    scenaPrecedente: state.scenaCorrente, scenaCorrente: destination,
    fallbackLocationActivity: destination.scena === 'citta' || destination.scena === 'percorso' ? state.fallbackLocationActivity : null,
  } }
}
