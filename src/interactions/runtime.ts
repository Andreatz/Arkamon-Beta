import { ALLENATORI, getAllenatore, getIncontri, getPokemon, squadraAllenatore } from '@/data'
import { getLocalMap } from '@/data/localMaps'
import { SECRET_LOCATION_ID, canAccessSecretLocation } from '@/data/secretLocation'
import { calcolaHPMax, determinaIniziativa } from '@/engine/battleEngine'
import { nuovoTurno } from '@/engine/turnoOverworld'
import type { NavigazioneScena, PokemonIstanza, PosizioneAvatar, PosizioniMappeLocali, StatoBattaglia, StatoGiocatore, StatoTurnoOverworld } from '@/types'
import { validateInteraction } from './schema'
import type { InteractionDefinition, InteractionLogEntry, InteractionLoss, InteractionProgress, InteractionResources, PendingInteractionBattle } from './types'
import { ARRIVAL_ACTION_KINDS, interactionTrigger } from './types'
import { isRouteLocation } from '@/data/routeLocation'
import { getShopItem } from '@/shop/catalog'
import { contentPlaceOf } from '@/data/contentPlace'
import type { OggettoId } from '@/types'

/** Structural input lets the game store commit all changes in a single persisted update. */
export interface InteractionRuntimeState {
  giocatore1: StatoGiocatore
  giocatore2: StatoGiocatore
  giocatoreAttivo: 1 | 2
  posizione1: PosizioneAvatar
  posizione2: PosizioneAvatar
  posizioniLocali1: PosizioniMappeLocali
  posizioniLocali2: PosizioniMappeLocali
  turnoOverworld: StatoTurnoOverworld
  battaglia: StatoBattaglia | null
  scenaCorrente: NavigazioneScena
  scenaPrecedente: NavigazioneScena | null
  rivaleStarterId: number | null
  interactionProgress: InteractionProgress
}
export type InteractionPatch = Partial<Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2' | 'turnoOverworld' | 'battaglia' | 'scenaCorrente' | 'scenaPrecedente' | 'interactionProgress'
  | 'giocatoreAttivo' | 'posizione1' | 'posizione2' | 'posizioniLocali1' | 'posizioniLocali2'>>
export interface InteractionResolution { ok: boolean; message: string; patch?: InteractionPatch }
/** Messaggio da mostrare dopo un evento all'arrivo o all'inizio di un turno saltato. */
export interface InteractionNotice { playerId: 1 | 2; title: string; message: string }
/** Battuta e, se c'è, esito privato: quello che legge chi ha completato l'interazione. */
export function interactionMessage(definition: Pick<InteractionDefinition, 'dialogue' | 'outcome'>, fallback: string): string {
  const text = [definition.dialogue.trim(), definition.outcome?.trim() ?? ''].filter(Boolean).join('\n\n')
  return text || fallback
}
export function isInteractionComplete(progress: InteractionProgress, definition: Pick<InteractionDefinition, 'id' | 'scope'>, playerId: 1 | 2): boolean {
  return progress.completedShared.includes(definition.id)
    || progress[playerId === 1 ? 'completed1' : 'completed2'].includes(definition.id)
}
export function interactionRequirementMessage(
  state: Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2' | 'interactionProgress'>,
  definition: InteractionDefinition, playerId: 1 | 2,
): string | null {
  const player = state[playerId === 1 ? 'giocatore1' : 'giocatore2']
  const r = definition.requirements
  const missingGyms = r.gymIds.filter((id) => !player.allenatoriSconfitti.has(id))
  if (missingGyms.length) return `Richiede le medaglie di: ${missingGyms.map((id) => getAllenatore(id)?.luogo ?? id).join(', ')}.`
  if (r.minLevel && !player.squadra.some((pokemon) => pokemon.livello >= r.minLevel)) return `Serve almeno un Arkamon in squadra di livello ${r.minLevel}.`
  if (player.monete < Math.max(r.minCoins, definition.cost.coins)) return `Servono almeno ${Math.max(r.minCoins, definition.cost.coins)} monete.`
  // 29 novembre 2026: requisiti e costi valgono per ogni oggetto, non soltanto per il Sacchettino Supremo.
  for (const [id, quantity] of Object.entries(r.items)) if ((player.inventario[id as OggettoId] ?? 0) < Number(quantity)) return `Servono ${quantity} × ${getShopItem(id)?.name ?? id}.`
  for (const [id, quantity] of Object.entries(definition.cost.items)) if ((player.inventario[id as OggettoId] ?? 0) < Number(quantity)) return `Il costo è ${quantity} × ${getShopItem(id)?.name ?? id}.`
  if (r.completedInteractions.some((id) => !isInteractionComplete(state.interactionProgress, { id, scope: 'player' }, playerId))) return 'Completa prima le tappe precedenti indicate nel diario.'
  return null
}
function changeResources(player: StatoGiocatore, resources: InteractionResources, sign: 1 | -1): StatoGiocatore {
  const inventory = { ...player.inventario }
  // Prima del 29 novembre 2026 costi e premi muovevano solo il Sacchettino Supremo: gli altri oggetti venivano ignorati.
  for (const [id, quantity] of Object.entries(resources.items)) {
    const key = id as OggettoId
    inventory[key] = Math.min(999_999, Math.max(0, (inventory[key] ?? 0) + sign * Number(quantity)))
  }
  return { ...player, monete: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, player.monete + sign * resources.coins)), inventario: inventory }
}
function appendLog(progress: InteractionProgress, playerId: 1 | 2, entry: InteractionLogEntry): InteractionProgress {
  const key = playerId === 1 ? 'log1' : 'log2'
  return { ...progress, [key]: [...progress[key], entry].slice(-100) }
}
function complete(progress: InteractionProgress, pending: Pick<PendingInteractionBattle, 'interactionId' | 'playerId' | 'scope'>): InteractionProgress {
  const key = pending.scope === 'shared' ? 'completedShared' : pending.playerId === 1 ? 'completed1' : 'completed2'
  return { ...progress, [key]: [...new Set([...progress[key], pending.interactionId])] }
}
function makePokemon(speciesId: number, level: number, token: string): PokemonIstanza | null {
  const species = getPokemon(speciesId)
  if (!species) return null
  const pokemon: PokemonIstanza = { istanzaId: token, specieId: speciesId, nome: species.nome, livello: level, xp: 0, hp: 0 }
  pokemon.hp = calcolaHPMax(pokemon)
  return pokemon
}
function makeBattle(state: InteractionRuntimeState, definition: InteractionDefinition, player: StatoGiocatore, rng: () => number): StatoBattaglia | null {
  const pokemonA = player.squadra.find((p) => p.hp > 0)
  if (!pokemonA) return null
  const a = definition.action
  let opponents: PokemonIstanza[] = []
  let trainerId: number | undefined
  let type: StatoBattaglia['tipo'] = 'Selvatico'
  let intro = definition.title
  if (a.kind === 'trainer') {
    const trainer = getAllenatore(a.trainerId)
    if (!trainer) return null
    trainerId = trainer.id; type = trainer.tipo === 'PVP' ? 'PVP' : 'NPC'; intro = `${trainer.nome} ti sfida!`
    opponents = squadraAllenatore(trainer, state.rivaleStarterId).flatMap((slot, index) => {
      const pokemon = makePokemon(slot.pokemonId, slot.livello, `interaction-${definition.id}-${player.id}-${index}`)
      return pokemon ? [pokemon] : []
    })
  } else if (a.kind === 'encounter') {
    const pokemon = makePokemon(a.speciesId, a.level, `interaction-${definition.id}-${player.id}`)
    if (pokemon) opponents = [pokemon]
  } else if (a.kind === 'bush') {
    const entries = getIncontri(contentPlaceOf(definition.mapId), a.bush)
    const weight = (rarity: string) => rarity === 'Comune' ? 60 : rarity === 'Medio' ? 30 : 10
    let choice = Math.min(.99999999, Math.max(0, rng())) * entries.reduce((sum, e) => sum + weight(e.probabilita), 0)
    const entry = entries.find((e) => { choice -= weight(e.probabilita); return choice < 0 })
    if (entry) {
      const level = entry.livelloMin + Math.floor(Math.min(.99999999, Math.max(0, rng())) * (entry.livelloMax - entry.livelloMin + 1))
      const pokemon = makePokemon(entry.pokemonId, level, `interaction-${definition.id}-${player.id}`)
      if (pokemon) opponents = [pokemon]
    }
  }
  if (!opponents.length) return null
  const pokemonB = opponents[0]
  return {
    tipo: type, pokemonA, pokemonB, squadraA: player.squadra, ...(trainerId !== undefined ? { squadraB: opponents, allenatoreId: trainerId } : {}),
    hpMaxA: calcolaHPMax(pokemonA), hpMaxB: calcolaHPMax(pokemonB),
    turnoCorrente: determinaIniziativa(pokemonA.livello, pokemonB.livello, rng, pokemonA.stato?.tipo, pokemonB.stato?.tipo),
    luogoRitorno: definition.mapId, log: [intro], evoluzioneInAttesa: null,
  }
}

/** Toglie ciò che il giocatore possiede, fino a quanto indicato; restituisce anche il dettaglio della perdita. */
export function applyLoss(player: StatoGiocatore, loss: InteractionLoss): { player: StatoGiocatore; text: string } {
  const coins = Math.min(player.monete, loss.coins + Math.floor(player.monete * loss.coinsPercent / 100))
  const inventory = { ...player.inventario }
  const lostItems: string[] = []
  for (const [id, quantity] of Object.entries(loss.items)) {
    const key = id as OggettoId
    const taken = Math.min(inventory[key] ?? 0, Number(quantity))
    if (taken <= 0) continue
    inventory[key] = (inventory[key] ?? 0) - taken
    lostItems.push(`${taken} × ${getShopItem(id)?.name ?? id}`)
  }
  const parts = [...(coins > 0 ? [`${coins} monete`] : []), ...lostItems]
  return { player: { ...player, monete: player.monete - coins, inventario: inventory }, text: parts.length ? `Perdi ${parts.join(', ')}.` : 'Non hai niente da perdere.' }
}
const heldKey = (playerId: 1 | 2) => playerId === 1 ? 'heldTurns1' as const : 'heldTurns2' as const
function hold(progress: InteractionProgress, playerId: 1 | 2, turns: number): InteractionProgress {
  return turns > 0 ? { ...progress, [heldKey(playerId)]: Math.min(5, (progress[heldKey(playerId)] ?? 0) + turns) } : progress
}
const turnsLabel = (turns: number) => turns === 1 ? 'il prossimo turno' : `i prossimi ${turns} turni`

interface SpecialOutcome { player: StatoGiocatore; progress: InteractionProgress; message: string; endsTurn: boolean; travel?: { mapId: string; nodeId: string }; rewarded: boolean }
/** Fermo, furto, prova e viaggio: stessa logica per il comando e per l'arrivo. */
function resolveSpecialAction(definition: InteractionDefinition, player: StatoGiocatore, progress: InteractionProgress, playerId: 1 | 2, rng: () => number): SpecialOutcome | null {
  const a = definition.action
  const lead = interactionMessage(definition, '')
  const join = (...parts: string[]) => parts.filter(Boolean).join(' ')
  if (a.kind === 'hold') return { player, progress: hold(progress, playerId, a.turns), message: join(lead, `Resti fermo per ${turnsLabel(a.turns)}.`), endsTurn: true, rewarded: true }
  if (a.kind === 'penalty') {
    const loss = applyLoss(player, a.loss)
    return { player: loss.player, progress, message: join(lead, loss.text), endsTurn: false, rewarded: true }
  }
  if (a.kind === 'travel') {
    const destination = getLocalMap(a.mapId)
    const node = destination?.nodes.find((entry) => entry.id === a.nodeId)
    return { player, progress, message: join(lead, `Arrivi a ${a.mapId.replace(/_/g, ' ')}${node ? ` · ${node.label}` : ''}.`), endsTurn: true, travel: { mapId: a.mapId, nodeId: a.nodeId }, rewarded: true }
  }
  if (a.kind === 'check') {
    const roll = 1 + Math.floor(Math.min(.99999999, Math.max(0, rng())) * a.die)
    const success = roll >= a.target
    const head = `Tiro d${a.die}: ${roll} (serve ${a.target} o più) · ${success ? 'riuscita' : 'fallita'}.`
    if (success) return { player, progress, message: join(lead, head, a.successText), endsTurn: false, rewarded: true }
    const loss = applyLoss(player, a.failure)
    const lossText = resourcesLost(a.failure) ? loss.text : ''
    const holdText = a.failureHoldTurns ? `Resti fermo per ${turnsLabel(a.failureHoldTurns)}.` : ''
    return { player: loss.player, progress: hold(progress, playerId, a.failureHoldTurns), message: join(lead, head, a.failureText, lossText, holdText), endsTurn: a.failureHoldTurns > 0, rewarded: false }
  }
  return null
}
const resourcesLost = (loss: InteractionLoss) => loss.coins > 0 || loss.coinsPercent > 0 || Object.values(loss.items).some((q) => Number(q) > 0)
function travelPatch(state: InteractionRuntimeState, playerId: 1 | 2, travel: { mapId: string; nodeId: string }): InteractionPatch {
  const positionKey = playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'
  return {
    [playerId === 1 ? 'posizione1' : 'posizione2']: { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: travel.mapId },
    [positionKey]: { ...state[positionKey], [travel.mapId]: travel.nodeId },
    scenaPrecedente: state.scenaCorrente,
    scenaCorrente: { scena: isRouteLocation(travel.mapId) ? 'percorso' : 'citta', payload: { luogo: travel.mapId } },
  }
}

export function resolveConfiguredInteraction(state: InteractionRuntimeState, definition: InteractionDefinition | undefined, playerId: 1 | 2, rng: () => number = Math.random): InteractionResolution {
  const failure = (message: string): InteractionResolution => ({ ok: false, message })
  if (!definition || validateInteraction(definition)) return failure('Questa interazione non è più disponibile.')
  if (!definition.enabled) return failure('Questa interazione è disattivata.')
  if (interactionTrigger(definition) === 'arrival') return failure('Questo evento parte da solo, all’arrivo sul pallino.')
  const playerKey = playerId === 1 ? 'giocatore1' : 'giocatore2'
  const player = state[playerKey]
  const world = state[playerId === 1 ? 'posizione1' : 'posizione2']
  const positions = state[playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2']
  const map = getLocalMap(definition.mapId)!
  if (state.battaglia || state.interactionProgress.pendingBattle) return failure('Concludi prima la battaglia in corso.')
  if (state.giocatoreAttivo !== playerId || state.turnoOverworld.giocatoreAttivo !== playerId || state.turnoOverworld.azioniRimaste <= 0) return failure('Il turno di questo giocatore è concluso.')
  if (world.mappaId !== 'mappa-principale' || world.luogo !== definition.mapId || (positions[map.id] ?? map.startNode) !== definition.nodeId) return failure('Raggiungi il pallino di questa interazione.')
  if (definition.mapId === SECRET_LOCATION_ID && !canAccessSecretLocation(player, world)) return failure('Il passaggio segreto non è ancora disponibile.')
  const bushKey = definition.action.kind === 'bush' ? `${map.id}:${definition.action.bush}` : null
  const bushExplored = !!bushKey && (player.cespugliVisitati.has(bushKey) || isInteractionComplete(state.interactionProgress, definition, playerId))
  // Profumo speciale (Database): permette di esplorare di nuovo un cespuglio già visitato.
  const useScent = bushExplored && (player.inventario['special-scent'] ?? 0) > 0
  if (bushExplored && !useScent) return failure('Questo cespuglio è già stato esplorato. Un Profumo speciale permette di esplorarlo di nuovo.')
  if (!bushKey && !definition.repeatable && isInteractionComplete(state.interactionProgress, definition, playerId)) return failure('Questa interazione è già stata completata.')
  const requirement = interactionRequirementMessage(state, definition, playerId)
  if (requirement) return failure(requirement)
  const a = definition.action
  // Opening a shop is free. The atomic checkout validates the same point again.
  if (a.kind === 'shop') {
    if (state.scenaCorrente.scena !== 'citta' || state.scenaCorrente.payload?.luogo !== map.id) return failure('Apri la mappa della città e raggiungi il pallino dell’Arkastore.')
    return { ok: true, message: 'Arkastore disponibile sul pallino. Il turno si conclude soltanto all’acquisto.' }
  }
  if (a.kind === 'trainer' && player.allenatoriSconfitti.has(a.trainerId)) return failure('Questo allenatore è già stato sconfitto.')
  const startsBattle = a.kind === 'trainer' || a.kind === 'encounter' || a.kind === 'bush'
  const battle = startsBattle ? makeBattle(state, definition, player, rng) : null
  if (startsBattle && !battle) return failure('Serve un Arkamon vivo in squadra per affrontare questo incontro.')
  let updatedPlayer = changeResources(player, definition.cost, -1)
  if (useScent) updatedPlayer = { ...updatedPlayer, inventario: { ...updatedPlayer.inventario, 'special-scent': (updatedPlayer.inventario['special-scent'] ?? 1) - 1 } }
  let progress = state.interactionProgress
  const special = resolveSpecialAction(definition, updatedPlayer, progress, playerId, rng)
  if (special) {
    updatedPlayer = special.rewarded ? changeResources(special.player, definition.reward, 1) : special.player
    progress = special.progress
    if (!definition.repeatable) progress = complete(progress, { interactionId: definition.id, playerId, scope: definition.scope })
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId: map.id, nodeId: definition.nodeId, message: special.message.slice(0, 4000) })
    return {
      ok: true, message: special.message,
      patch: {
        [playerKey]: updatedPlayer, interactionProgress: progress, turnoOverworld: nuovoTurno(playerId),
        ...(special.travel ? travelPatch(state, playerId, special.travel) : {}),
      },
    }
  }
  const pending: PendingInteractionBattle = { interactionId: definition.id, playerId, title: definition.title, mapId: map.id, nodeId: definition.nodeId, scope: definition.scope, reward: structuredClone(definition.reward) }
  if (battle) {
    progress = { ...progress, pendingBattle: pending }
    if (a.kind === 'bush') updatedPlayer = { ...updatedPlayer, cespugliVisitati: new Set([...updatedPlayer.cespugliVisitati, `${map.id}:${a.bush}`]) }
  } else {
    if (a.kind === 'heal') updatedPlayer = { ...updatedPlayer, squadra: updatedPlayer.squadra.map((p) => {
      const { stato: _stato, ...clean } = p
      return { ...clean, hp: calcolaHPMax(clean) }
    }) }
    updatedPlayer = changeResources(updatedPlayer, definition.reward, 1)
    if (!definition.repeatable) progress = complete(progress, pending)
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId: map.id, nodeId: definition.nodeId, message: interactionMessage(definition, a.kind === 'heal' ? 'La squadra è stata curata.' : 'Interazione completata.').slice(0, 4000) })
  }
  return {
    ok: true, message: useScent ? 'Usi un Profumo speciale: il cespuglio si anima di nuovo.' : interactionMessage(definition, battle ? 'La sfida ha inizio.' : a.kind === 'heal' ? 'La squadra è stata curata.' : 'Interazione completata.'),
    patch: {
      [playerKey]: updatedPlayer, interactionProgress: progress, turnoOverworld: nuovoTurno(playerId),
      ...(battle ? { battaglia: battle, scenaPrecedente: state.scenaCorrente, scenaCorrente: { scena: 'battaglia' as const } } : {}),
    },
  }
}

/** Rewards are deferred until the real battle result, including capture; retrying cannot pay twice. */
export function finalizeConfiguredBattle(state: InteractionRuntimeState): InteractionPatch {
  const pending = state.interactionProgress.pendingBattle
  if (!pending) return {}
  const outcome = state.battaglia?.checkpoint?.outcome
  let progress: InteractionProgress = { ...state.interactionProgress, pendingBattle: null }
  const completed = isInteractionComplete(progress, { id: pending.interactionId, scope: pending.scope }, pending.playerId)
  const belongsToBattle = state.giocatoreAttivo === pending.playerId && state.battaglia?.luogoRitorno === pending.mapId
    && state.battaglia.pokemonB.istanzaId.startsWith(`interaction-${pending.interactionId}-${pending.playerId}`)
  const success = belongsToBattle && outcome === 'vittoria'
  const playerKey = pending.playerId === 1 ? 'giocatore1' : 'giocatore2'
  let player = state[playerKey]
  if (success && !completed) {
    player = changeResources(player, pending.reward, 1)
    progress = complete(progress, pending)
  }
  progress = appendLog(progress, pending.playerId, {
    interactionId: pending.interactionId, title: pending.title, mapId: pending.mapId, nodeId: pending.nodeId,
    message: success ? 'Sfida completata; ricompensa assegnata.' : 'Sfida non completata; nessuna ricompensa aggiuntiva.',
  })
  return { [playerKey]: player, interactionProgress: progress }
}

export function collectedGymCount(player: Pick<StatoGiocatore, 'allenatoriSconfitti'>): number {
  return ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra' && player.allenatoriSconfitti.has(trainer.id)).length
}

/**
 * Eventi all'arrivo (29 novembre 2026): partono da soli quando il giocatore entra in un pallino,
 * senza consumare azioni. Un fermo, o una prova fallita con fermo, chiude subito il turno.
 * Requisiti non soddisfatti, eventi già completati o l'altro giocatore assente (se richiesto)
 * lasciano l'evento in attesa senza messaggi.
 */
export function resolveArrivalInteractions(
  state: InteractionRuntimeState, interactions: readonly InteractionDefinition[], playerId: 1 | 2, mapId: string, nodeId: string, rng: () => number = Math.random,
): { patch: InteractionPatch; notices: InteractionNotice[] } {
  const playerKey = playerId === 1 ? 'giocatore1' : 'giocatore2'
  const other = state[playerId === 1 ? 'posizione2' : 'posizione1']
  let player = state[playerKey]
  let progress = state.interactionProgress
  let endsTurn = false
  const notices: InteractionNotice[] = []
  for (const definition of interactions) {
    if (endsTurn) break
    if (interactionTrigger(definition) !== 'arrival' || !definition.enabled || definition.mapId !== mapId || definition.nodeId !== nodeId) continue
    if (!ARRIVAL_ACTION_KINDS.includes(definition.action.kind) || validateInteraction(definition)) continue
    if (!definition.repeatable && isInteractionComplete(progress, definition, playerId)) continue
    if (definition.arrivalNeedsBothPlayers && !(other.mappaId === 'mappa-principale' && other.luogo === mapId)) continue
    if (interactionRequirementMessage({ ...state, [playerKey]: player, interactionProgress: progress }, definition, playerId)) continue
    let message: string
    const special = resolveSpecialAction(definition, player, progress, playerId, rng)
    if (special) {
      player = special.rewarded ? changeResources(special.player, definition.reward, 1) : special.player
      progress = special.progress
      message = special.message
      endsTurn = special.endsTurn
    } else {
      if (definition.action.kind === 'heal') player = { ...player, squadra: player.squadra.map((p) => {
        const { stato: _stato, ...clean } = p
        return { ...clean, hp: calcolaHPMax(clean) }
      }) }
      player = changeResources(player, definition.reward, 1)
      message = interactionMessage(definition, definition.action.kind === 'heal' ? 'La squadra è stata curata.' : definition.title)
    }
    if (!definition.repeatable) progress = complete(progress, { interactionId: definition.id, playerId, scope: definition.scope })
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId, nodeId, message: message.slice(0, 4000) })
    notices.push({ playerId, title: definition.title, message })
  }
  if (!notices.length) return { patch: {}, notices }
  return { patch: { [playerKey]: player, interactionProgress: progress, ...(endsTurn ? { turnoOverworld: nuovoTurno(playerId) } : {}) }, notices }
}

/**
 * Turno saltato: quando il turno passa a un giocatore fermo, il turno resta suo ma senza azioni
 * (può solo passarlo) e il conteggio scende di uno. Funzione pura usata a ogni salvataggio.
 */
export function applyHeldTurnStart(
  previous: Pick<InteractionRuntimeState, 'turnoOverworld'>, next: Pick<InteractionRuntimeState, 'turnoOverworld' | 'interactionProgress' | 'giocatoreAttivo'>,
  playerName: (playerId: 1 | 2) => string = (id) => `Giocatore ${id}`,
): { patch: Pick<InteractionRuntimeState, 'turnoOverworld' | 'interactionProgress'>; notice: InteractionNotice } | null {
  const turn = next.turnoOverworld
  if (turn === previous.turnoOverworld || turn.giocatoreAttivo === previous.turnoOverworld.giocatoreAttivo || turn.azioniRimaste <= 0) return null
  const playerId = turn.giocatoreAttivo
  const held = next.interactionProgress[heldKey(playerId)] ?? 0
  if (held <= 0) return null
  const remaining = held - 1
  const { [heldKey(playerId)]: _held, ...rest } = next.interactionProgress
  return {
    patch: { turnoOverworld: { ...turn, azioniRimaste: 0 }, interactionProgress: remaining > 0 ? { ...rest, [heldKey(playerId)]: remaining } : rest },
    notice: { playerId, title: 'Turno saltato', message: `${playerName(playerId)} è fermo e salta questo turno${remaining ? `: ne resta ${remaining === 1 ? 'un altro' : `altri ${remaining}`}` : ''}. Passa il turno.` },
  }
}
