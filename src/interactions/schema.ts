import { getLocalMap } from '@/data/localMaps'
import { getAllenatore, getIncontri, getPokemon, ALLENATORI } from '@/data'
import type { InteractionAction, InteractionCatalog, InteractionDefinition, InteractionLoss, InteractionProgress, InteractionResources, RoadBlockDefinition } from './types'
import { ARRIVAL_ACTION_KINDS, emptyInteractionProgress, FREE_DUEL_ID, MAIN_MAP_BLOCK_ID } from './types'
import { OPENING_DUEL_ID } from './openingDuel'
import { getHiddenLocation } from '@/data/secretLocation'
import { OPENING_TOWN_ID } from '@/data/openingTown'
import { MAIN_MAP_COORDS } from '@/data/mainMapCoords'

const MAIN_MAP_LOCATIONS = new Set(Object.keys(MAIN_MAP_COORDS))
import { areMainMapNodesConnected } from '@/data/mainMapRoads'
import { isSecretLocationConnection } from '@/data/secretLocation'
import { hasArkaStore, isShopItemId } from '@/shop/catalog'
import { contentPlaceOf } from '@/data/contentPlace'

/** Massimo di interazioni in un catalogo: 600 fino al 1° dicembre 2026, poi 1.000 per i contenuti del documento. */
export const MAX_CATALOG_INTERACTIONS = 1000

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const integer = (value: unknown, max = 1_000_000): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value)
const signedCoins = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= 100_000
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max
/** Legacy impossible edges remain visible only until removed, never selectable anew. */
export function completionPrerequisiteOptions(entries: readonly InteractionDefinition[], draft: InteractionDefinition): InteractionDefinition[] {
  return entries.filter((entry) => entry.id !== draft.id && entry.action.kind !== 'shop'
    && (!entry.repeatable || draft.requirements.completedInteractions.includes(entry.id)))
}
export function validResources(value: unknown): value is InteractionResources {
  if (!object(value) || !integer(value.coins) || !object(value.items)) return false
  return Object.entries(value.items).every(([id, quantity]) => isShopItemId(id) && integer(quantity, 999))
}

export function validLoss(value: unknown): value is InteractionLoss {
  return object(value) && integer(value.coins) && integer(value.coinsPercent, 100) && validResources({ coins: 0, items: value.items })
}
const lossIsEmpty = (loss: InteractionLoss) => !loss.coins && !loss.coinsPercent && !Object.values(loss.items).some((q) => Number(q) > 0)
const resourcesAreEmpty = (resources: InteractionResources) => !resources.coins && !Object.values(resources.items).some((q) => Number(q) > 0)
/** Attività che possono ripetersi: nessuna assegna premi quando è ripetibile. */
const REPEATABLE_KINDS = ['dialogue', 'heal', 'shop', 'travel', 'hold', 'penalty', 'check', 'duel', 'recap', 'manual']
const ACTION_KINDS = ['dialogue', 'heal', 'shop', 'trainer', 'bush', 'encounter', 'hold', 'travel', 'penalty', 'check', 'duel', 'recap', 'manual']

/** Strict import: invalid nodes and unknown game IDs never become executable content. */
export function validateInteraction(value: unknown): string | null {
  if (!object(value) || !validId(value.id)) return 'Identificatore dell’interazione non valido.'
  const map = typeof value.mapId === 'string' ? getLocalMap(value.mapId) : undefined
  if (!map || !map.nodes.some((node) => node.id === value.nodeId)) return 'Mappa o pallino inesistente.'
  if (!text(value.title, 120) || !value.title.trim()) return 'Inserisci un titolo (massimo 120 caratteri).'
  if (!text(value.dialogue, 4000)) return 'Il dialogo può contenere al massimo 4.000 caratteri.'
  if (value.outcome !== undefined && !text(value.outcome, 4000)) return 'L’esito può contenere al massimo 4.000 caratteri.'
  if (!['player', 'shared'].includes(String(value.scope)) || typeof value.enabled !== 'boolean' || typeof value.repeatable !== 'boolean') return 'Completamento o disponibilità non validi.'
  const r = value.requirements
  if (!object(r) || !integer(r.minLevel, 100) || !integer(r.minCoins) || !Array.isArray(r.gymIds)
    || !r.gymIds.every((id) => integer(id) && ALLENATORI.some((trainer) => trainer.id === id && trainer.tipo === 'Capopalestra'))
    || !Array.isArray(r.completedInteractions) || !r.completedInteractions.every(validId)
    || r.completedInteractions.includes(value.id) || !validResources({ coins: 0, items: r.items })
    || (r.withOtherPlayer !== undefined && typeof r.withOtherPlayer !== 'boolean') || (r.playerId !== undefined && r.playerId !== 1 && r.playerId !== 2)
    || (r.minGyms !== undefined && !integer(r.minGyms, 8))) return 'Requisiti non validi: controlla livelli, medaglie, oggetti e tappe precedenti.'
  if (!validResources(value.cost) || !validResources(value.reward)) return 'Costi o ricompense non validi.'
  const a = value.action
  if (!object(a) || !ACTION_KINDS.includes(String(a.kind))) return 'Scegli un’attività valida.'
  if (a.kind === 'duel') {
    const rewards = a.rewards
    if (!object(rewards) || !(['winner', 'loser', 'challenger', 'opponent'] as const).every((key) => validResources(rewards[key]))) return 'Premi della sfida fra i giocatori non validi.'
    if (value.repeatable && !(['winner', 'loser', 'challenger', 'opponent'] as const).every((key) => resourcesAreEmpty(rewards[key] as InteractionResources))) return 'Una sfida ripetibile non può assegnare premi.'
  }
  if (a.kind === 'trainer' && a.coins !== undefined && (!object(a.coins) || !signedCoins(a.coins.win) || !signedCoins(a.coins.loss))) return 'Le monete in più o in meno dell’allenatore vanno da −100.000 a 100.000.'
  if (a.kind === 'hold' && (!integer(a.turns, 5) || a.turns < 1)) return 'Il fermo dura da 1 a 5 turni.'
  if (a.kind === 'travel') {
    const destination = typeof a.mapId === 'string' ? getLocalMap(a.mapId) : undefined
    if (!destination || destination.id === map.id || !destination.nodes.some((node) => node.id === a.nodeId)) return 'Scegli come destinazione del viaggio un pallino di un altro luogo.'
    // 7 dicembre 2026: i teletrasporti dell'Etna portano anche nei luoghi nascosti (Nascondiglio, luogo leggendario del Vesuvio);
    // restano esclusi quelli che richiedono le otto medaglie (Lega) e l'apertura.
    const hidden = getHiddenLocation(destination.id)
    if (hidden?.requiresAllGyms || destination.id === OPENING_TOWN_ID || (!hidden && !MAIN_MAP_LOCATIONS.has(destination.id))) return 'Il viaggio porta solo a luoghi della mappa principale o a luoghi nascosti liberi, non alla Lega o all’apertura.'
    if (a.ticket !== undefined && !isShopItemId(String(a.ticket))) return 'Il biglietto del viaggio deve essere un oggetto del gioco.'
  }
  if (a.kind === 'penalty' && (!validLoss(a.loss) || lossIsEmpty(a.loss))) return 'Indica che cosa perde il giocatore: monete, una percentuale delle monete o oggetti.'
  if (a.kind === 'check') {
    if ((a.die !== 6 && a.die !== 20) || !integer(a.target, a.die) || a.target < 1) return 'La prova usa un d6 o un d20 e un valore da raggiungere compreso nel dado.'
    if (!text(a.successText, 1000) || !text(a.failureText, 1000)) return 'I testi della prova possono contenere al massimo 1.000 caratteri.'
    if (!validLoss(a.failure) || !integer(a.failureHoldTurns, 5)) return 'Perdita o fermo in caso di fallimento non validi.'
  }
  if (a.kind === 'manual' && (!text(a.successText, 1000) || !text(a.failureText, 1000))) return 'I testi di riuscita e fallimento possono contenere al massimo 1.000 caratteri.'
  if (value.trigger !== undefined && !['interact', 'arrival', 'victory', 'capture'].includes(String(value.trigger))) return 'Scegli quando parte l’interazione.'
  if (value.captureSpecies !== undefined && (!Array.isArray(value.captureSpecies) || value.captureSpecies.length > 300
    || !value.captureSpecies.every((id) => integer(id) && !!getPokemon(id)))) return 'Specie della cattura non valide.'
  if (value.trigger === 'capture' && !(value.captureSpecies as unknown[] | undefined)?.length) return 'Indica le specie la cui cattura fa partire l’evento.'
  if (value.arrivalNeedsBothPlayers !== undefined && typeof value.arrivalNeedsBothPlayers !== 'boolean') return 'Condizione dei due giocatori non valida.'
  if (value.rewardBothPlayers !== undefined && typeof value.rewardBothPlayers !== 'boolean') return 'Ricompensa per entrambi i giocatori non valida.'
  if (value.trigger === 'arrival' || value.trigger === 'victory' || value.trigger === 'capture') {
    if (!ARRIVAL_ACTION_KINDS.includes(a.kind as InteractionAction['kind'])) return 'In automatico partono solo dialoghi, cure, fermi, furti e prove.'
    if (!resourcesAreEmpty(value.cost)) return 'Un evento automatico non ha un costo: usa un furto.'
  }
  if (value.trigger !== 'arrival' && value.arrivalNeedsBothPlayers) return 'La condizione dei due giocatori vale solo per gli eventi all’arrivo.'
  if (a.kind === 'shop' && (!hasArkaStore(map.id) || !value.repeatable || value.cost.coins > 0 || value.reward.coins > 0
    || Object.values(value.cost.items).some(q => Number(q) > 0) || Object.values(value.reward.items).some(q => Number(q) > 0))) {
    return 'Un Arkastore deve essere ripetibile, in una città e senza costi o premi di apertura: si pagano soltanto gli acquisti.'
  }
  if (a.kind === 'trainer') {
    const trainer = integer(a.trainerId) ? getAllenatore(a.trainerId) : undefined
    if (!trainer || trainer.luogo !== contentPlaceOf(map.id) || !trainer.squadra.length) return 'L’allenatore deve appartenere al luogo selezionato.'
  }
  if (a.kind === 'bush' && (typeof a.bush !== 'string' || !getIncontri(contentPlaceOf(map.id), a.bush).length)) return 'Il cespuglio scelto non ha incontri definiti in questo luogo.'
  if (a.kind === 'encounter' && (!integer(a.speciesId) || !getPokemon(a.speciesId) || !integer(a.level, 100) || a.level < 5)) return 'Seleziona una specie esistente e un livello fra 5 e 100.'
  if (a.kind === 'encounter' && a.noCapture !== undefined && typeof a.noCapture !== 'boolean') return 'L’incontro senza cattura non è valido.'
  if (value.repeatable && !REPEATABLE_KINDS.includes(String(a.kind))) return 'Battaglie, cespugli e incontri non possono essere ripetibili.'
  if (value.repeatable && (value.reward.coins > 0 || Object.values(value.reward.items).some((q) => Number(q) > 0))) return 'Le attività ripetibili non possono assegnare ricompense.'
  return null
}

/** Una strada bloccata deve indicare strade o pallini esistenti; le condizioni rimandano a tappe del catalogo. */
export function validateRoadBlock(value: unknown, interactions: readonly InteractionDefinition[]): string | null {
  if (!object(value) || !validId(value.id)) return 'Identificatore della strada bloccata non valido.'
  if (!text(value.title, 120) || !value.title.trim()) return 'Dai un titolo alla strada bloccata (massimo 120 caratteri).'
  if (!text(value.message, 1000)) return 'Il messaggio può contenere al massimo 1.000 caratteri.'
  if (typeof value.enabled !== 'boolean' || !Array.isArray(value.roads) || !Array.isArray(value.nodes)) return 'Strade o pallini non validi.'
  const pairs = value.roads as unknown[]
  if (!pairs.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((end) => typeof end === 'string') && pair[0] !== pair[1])) return 'Ogni strada collega due punti diversi.'
  const roads = pairs as [string, string][]
  if (!roads.length && !value.nodes.length) return 'Indica almeno una strada o un pallino da chiudere.'
  if (value.mapId === MAIN_MAP_BLOCK_ID) {
    if (value.nodes.length) return 'Sulla mappa principale si chiudono solo strade fra due luoghi.'
    const missing = roads.find(([a, b]) => !areMainMapNodesConnected(a, b) && !isSecretLocationConnection(a, b))
    if (missing) return `La mappa principale non collega ${missing[0].replace(/_/g, ' ')} e ${missing[1].replace(/_/g, ' ')}.`
  } else {
    const map = typeof value.mapId === 'string' ? getLocalMap(value.mapId) : undefined
    if (!map) return 'Luogo inesistente.'
    const missing = roads.find(([a, b]) => !map.roads.some((road) => (road.from === a && road.to === b) || (road.from === b && road.to === a)))
    if (missing) return 'Una delle strade indicate non esiste in questa mappa.'
    if (!value.nodes.every((id) => typeof id === 'string' && map.nodes.some((node) => node.id === id))) return 'Uno dei pallini indicati non esiste in questa mappa.'
    if (value.nodes.includes(map.startNode)) return 'Il pallino d’ingresso della mappa non si può chiudere.'
  }
  const u = value.unlock
  if (!object(u) || typeof u.league !== 'boolean' || !Array.isArray(u.gymIds)
    || !u.gymIds.every((id) => integer(id) && ALLENATORI.some((trainer) => trainer.id === id && trainer.tipo === 'Capopalestra'))
    || !Array.isArray(u.completedInteractions) || !u.completedInteractions.every(validId)
    || (u.anyCompletedInteractions !== undefined && (!Array.isArray(u.anyCompletedInteractions) || !u.anyCompletedInteractions.every(validId)))) return 'Condizioni di riapertura non valide.'
  for (const id of [...u.completedInteractions as string[], ...(u.anyCompletedInteractions as string[] | undefined ?? [])]) {
    const entry = interactions.find((candidate) => candidate.id === id)
    if (!entry) return `La riapertura di «${value.title}» richiede un’interazione assente dal catalogo.`
    if (entry.repeatable || entry.action.kind === 'shop') return `La riapertura di «${value.title}» richiede un’attività che non registra il completamento.`
  }
  return null
}

export function validateCatalog(value: unknown, options: { allowLegacyRepeatableRequirements?: boolean; legacyInteractions?: readonly InteractionDefinition[] } = {}): { catalog?: InteractionCatalog; error?: string; warning?: string } {
  if (!object(value) || value.version !== 1 || !Array.isArray(value.interactions) || value.interactions.length > MAX_CATALOG_INTERACTIONS) return { error: `Formato non valido: importa un catalogo Arkamon versione 1 (massimo ${MAX_CATALOG_INTERACTIONS} interazioni).` }
  if (value.roadBlocks !== undefined && (!Array.isArray(value.roadBlocks) || value.roadBlocks.length > 200)) return { error: 'Le strade bloccate devono essere un elenco (massimo 200).' }
  const ids = new Set<string>()
  for (const entry of value.interactions) {
    const error = validateInteraction(entry)
    if (error) return { error }
    const interaction = entry as InteractionDefinition
    if (ids.has(interaction.id)) return { error: 'Due interazioni hanno lo stesso identificatore.' }
    if (interaction.id === FREE_DUEL_ID || interaction.id.startsWith(`${FREE_DUEL_ID}-`)) return { error: `L’identificatore «${FREE_DUEL_ID}» è riservato alla sfida libera fra i giocatori.` }
    if (interaction.id === OPENING_DUEL_ID) return { error: `L’identificatore «${OPENING_DUEL_ID}» è riservato alla prima sfida di Pordenone.` }
    ids.add(interaction.id)
  }
  const entries = value.interactions as InteractionDefinition[]
  let warning: string | undefined
  for (const entry of entries) {
    if (entry.requirements.completedInteractions.some((id) => !ids.has(id))) return { error: `La tappa «${entry.title}» richiede un’interazione assente dal catalogo.` }
    if (entry.requirements.completedInteractions.some((id) => entries.find((candidate) => candidate.id === id)!.action.kind === 'shop')) {
      return { error: `La tappa «${entry.title}» richiede un Arkastore: i negozi non si completano e non possono essere tappe precedenti.` }
    }
    const repeatableRequirements = entry.requirements.completedInteractions.filter((id) => entries.find((candidate) => candidate.id === id)!.repeatable)
    if (repeatableRequirements.length) {
      const message = `La tappa «${entry.title}» richiede un’attività ripetibile: queste attività non registrano completamenti e non possono essere tappe precedenti.`
      const existing = options.legacyInteractions?.find(candidate => candidate.id === entry.id)
      const unchangedLegacyEdges = repeatableRequirements.every(id => existing?.requirements.completedInteractions.includes(id)
        && options.legacyInteractions?.find(candidate => candidate.id === id)?.repeatable)
      if (!options.allowLegacyRepeatableRequirements && !unchangedLegacyEdges) return { error: message }
      // A formerly accepted catalog must remain editable and portable. Reading
      // it never executes the impossible dependency or erases unrelated entries.
      warning = `${message} Correggi il requisito nell’editor delle interazioni.`
    }
  }
  const visiting = new Set<string>(), done = new Set<string>()
  const cycle = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (done.has(id)) return false
    visiting.add(id)
    if (entries.find((e) => e.id === id)!.requirements.completedInteractions.some(cycle)) return true
    visiting.delete(id); done.add(id)
    return false
  }
  if (entries.some((entry) => cycle(entry.id))) return { error: 'Le tappe precedenti formano un ciclo: nessuna potrebbe essere iniziata.' }
  const blocks = (value.roadBlocks ?? []) as RoadBlockDefinition[]
  const blockIds = new Set<string>()
  for (const block of blocks) {
    const error = validateRoadBlock(block, entries)
    if (error) return { error }
    if (blockIds.has(block.id)) return { error: 'Due strade bloccate hanno lo stesso identificatore.' }
    blockIds.add(block.id)
  }
  return { catalog: { version: 1, interactions: structuredClone(entries), ...(value.roadBlocks !== undefined ? { roadBlocks: structuredClone(blocks) } : {}) }, ...(warning ? { warning } : {}) }
}

export function normalizeInteractionProgress(value: unknown): InteractionProgress {
  const result = emptyInteractionProgress()
  if (!object(value)) return result
  for (const key of ['completed1', 'completed2', 'completedShared'] as const) {
    if (Array.isArray(value[key])) result[key] = [...new Set(value[key].filter(validId))].slice(-2000)
  }
  for (const key of ['log1', 'log2'] as const) {
    if (Array.isArray(value[key])) result[key] = value[key].filter((entry) => {
      if (!object(entry) || !validId(entry.interactionId) || !text(entry.title, 120) || !text(entry.message, 4000)) return false
      const map = typeof entry.mapId === 'string' ? getLocalMap(entry.mapId) : undefined
      return !!map?.nodes.some((node) => node.id === entry.nodeId)
    }).slice(-100) as InteractionProgress[typeof key]
  }
  for (const key of ['heldTurns1', 'heldTurns2'] as const) if (integer(value[key], 5) && value[key] > 0) result[key] = value[key]
  const pending = value.pendingBattle
  if (object(pending) && validId(pending.interactionId) && (pending.playerId === 1 || pending.playerId === 2)
    && text(pending.title, 120) && ['player', 'shared'].includes(String(pending.scope)) && validResources(pending.reward)) {
    const map = typeof pending.mapId === 'string' ? getLocalMap(pending.mapId) : undefined
    if (map?.nodes.some((node) => node.id === pending.nodeId)) result.pendingBattle = structuredClone(pending) as unknown as NonNullable<InteractionProgress['pendingBattle']>
  }
  return result
}
