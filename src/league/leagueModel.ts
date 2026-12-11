import { ALLENATORI, getPokemon, squadraAllenatore } from '@/data'
import { calcolaHPMax, determinaIniziativa } from '@/engine/battleEngine'
import type { AllenatoreDef, PokemonIstanza, StatoBattaglia } from '@/types'

export interface LeagueOpponent {
  name: string
  team: { pokemonId: number; livello: number }[]
}
export interface LeagueConfiguration {
  version: 1
  /** The four consecutive battles are a confirmed rule. Content remains user configured. */
  opponents: [LeagueOpponent, LeagueOpponent, LeagueOpponent, LeagueOpponent]
  /**
   * Superquattro del giocatore 2 (29 novembre 2026, seconda mappa della Lega): se presenti,
   * `opponents` vale solo per il giocatore 1. Il Campione resta lo stesso per entrambi.
   */
  opponents2?: [LeagueOpponent, LeagueOpponent, LeagueOpponent, LeagueOpponent]
  champion: LeagueOpponent | null
  defeat: 'restart' | 'retry-stage' | null
  betweenBattleItems: boolean
  /** null means the optional champion decision has not been made. */
  championEnabled: boolean | null
}
export interface LeagueProgress {
  runId: string | null
  nextStage: number
  status: 'idle' | 'running' | 'defeated' | 'completed'
  attempt: number
  completedStages: number[]
  /** A completed fight is settled before the next opponent can be opened. */
  stageCompleted: boolean
}
export interface LeagueWinner {
  playerId: 1 | 2
  name: string
  team: PokemonIstanza[]
  completedAt: string
  runId: string
}
export interface LeagueState {
  version: 1
  config: LeagueConfiguration | null
  players: { 1: LeagueProgress; 2: LeagueProgress }
  winner: LeagueWinner | null
}
export const emptyLeagueProgress = (): LeagueProgress => ({ runId: null, nextStage: 0, status: 'idle', attempt: 0, completedStages: [], stageCompleted: false })
export const emptyLeagueState = (): LeagueState => ({ version: 1, config: null, players: { 1: emptyLeagueProgress(), 2: emptyLeagueProgress() }, winner: null })
export const draftLeagueConfiguration = (): LeagueConfiguration => ({ version: 1,
  opponents: [{ name: '', team: [] }, { name: '', team: [] }, { name: '', team: [] }, { name: '', team: [] }],
  champion: null, defeat: null, betweenBattleItems: true, championEnabled: null })
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const bounded = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max

export function validateLeagueOpponent(value: unknown): LeagueOpponent | null {
  if (!record(value) || typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80
    || !Array.isArray(value.team) || value.team.length < 1 || value.team.length > 6) return null
  const team: LeagueOpponent['team'] = []
  for (const entry of value.team) {
    if (!record(entry) || typeof entry.pokemonId !== 'number' || !getPokemon(entry.pokemonId) || !bounded(entry.livello, 5, 100)) return null
    team.push({ pokemonId: entry.pokemonId, livello: entry.livello })
  }
  return { name: leagueName(value.name), team }
}

/** Nomi cambiati dall'utente il 5 dicembre 2026: anche una Lega già salvata mostra quelli nuovi. */
const LEAGUE_RENAMES: Readonly<Record<string, string>> = { Para: 'Paradox', Dimi: 'Dimitri' }
function leagueName(name: string): string {
  const trimmed = name.trim()
  return LEAGUE_RENAMES[trimmed] ?? trimmed
}

/** Partial configuration is kept as a draft and can never start a campaign run. */
/**
 * Lega pronta dal Database (8 dicembre 2026, segnalazione dell'utente «è impossibile entrare alla Lega»): se la regia non ha
 * salvato una configurazione, al primo ingresso si usano i Superquattro del Database (separati per giocatore), il rivale come
 * Campione quando ha già lo starter scartato, la ripartenza dal primo incontro dopo una sconfitta e gli oggetti fra gli incontri.
 * Una configurazione salvata dall'Admin ha sempre la precedenza.
 */
export function defaultLeagueConfiguration(database: DatabaseLeague | null): LeagueConfiguration | null {
  if (!database) return null
  return { version: 1, opponents: structuredClone(database.players[1]), opponents2: structuredClone(database.players[2]),
    champion: database.champion ? structuredClone(database.champion) : null, defeat: 'restart', betweenBattleItems: true,
    championEnabled: !!database.champion }
}

/** La configurazione salvata, oppure quella del Database se l'Admin non ne ha salvata una. */
export function leagueConfigurationOrDefault(config: LeagueConfiguration | null, rivaleStarterId: number | null): LeagueConfiguration | null {
  return config ?? defaultLeagueConfiguration(leagueFromDatabase(ALLENATORI, rivaleStarterId, (trainer, starter) => squadraAllenatore(trainer, starter)))
}

export function normalizeLeagueConfiguration(value: unknown): LeagueConfiguration | null {
  if (!record(value) || value.version !== 1 || !Array.isArray(value.opponents) || value.opponents.length !== 4) return null
  const draft = (v: unknown): LeagueOpponent => {
    const valid = validateLeagueOpponent(v)
    if (valid) return valid
    return { name: record(v) && typeof v.name === 'string' ? leagueName(v.name).slice(0, 80) : '', team: [] }
  }
  const opponents2 = Array.isArray(value.opponents2) && value.opponents2.length === 4 ? { opponents2: value.opponents2.map(draft) as LeagueConfiguration['opponents'] } : {}
  return { version: 1, opponents: value.opponents.map(draft) as LeagueConfiguration['opponents'], ...opponents2,
    champion: value.champion ? draft(value.champion) : null,
    defeat: value.defeat === 'restart' || value.defeat === 'retry-stage' ? value.defeat : null,
    betweenBattleItems: typeof value.betweenBattleItems === 'boolean' ? value.betweenBattleItems : true,
    championEnabled: typeof value.championEnabled === 'boolean' ? value.championEnabled : null }
}

export function leagueConfigurationProblems(config: LeagueConfiguration | null): string[] {
  if (!config) return ['Configura i quattro Superquattro nell’Admin.']
  const owner = (player: 1 | 2) => config.opponents2 ? ` del giocatore ${player}` : ''
  const problems = [
    ...config.opponents.flatMap((opponent, index) => validateLeagueOpponent(opponent) ? [] : [`Superquattro ${index + 1}${owner(1)}: indica nome e squadra.`]),
    ...(config.opponents2 ?? []).flatMap((opponent, index) => validateLeagueOpponent(opponent) ? [] : [`Superquattro ${index + 1}${owner(2)}: indica nome e squadra.`]),
  ]
  if (config.defeat === null) problems.push('Scegli la regola dopo una sconfitta.')
  if (config.championEnabled === null) problems.push('Conferma se ci sarà un Campione finale.')
  if (config.championEnabled && !validateLeagueOpponent(config.champion)) problems.push('Indica nome e squadra del Campione finale.')
  return problems
}
/** Avversari nell'ordine degli incontri; con Superquattro separati, quelli del giocatore indicato. */
export function leagueOpponents(config: LeagueConfiguration, playerId: 1 | 2 = 1): LeagueOpponent[] {
  const four = playerId === 2 && config.opponents2 ? config.opponents2 : config.opponents
  return config.championEnabled && config.champion ? [...four, config.champion] : four
}
export function leagueTrainer(config: LeagueConfiguration, index: number, playerId: 1 | 2 = 1): AllenatoreDef | null {
  const opponent = leagueOpponents(config, playerId)[index]
  if (!opponent || !validateLeagueOpponent(opponent)) return null
  return { id: 1_000_001 + index, nome: opponent.name, luogo: 'Roma', tipo: index === 4 ? 'Campione' : 'Superquattro', squadra: opponent.team }
}

/** Superquattro di ciascun giocatore nella Lega come mappa (`leagueTrainerIds`). */
const MAP_LEAGUE_STAGES = 4

export function normalizeLeagueState(value: unknown, restorePokemon: (v: unknown) => PokemonIstanza | null, warn: (message: string) => void): LeagueState {
  const initial = emptyLeagueState()
  if (value === undefined) return initial
  if (!record(value) || value.version !== 1) { warn('La Lega non aveva un formato valido: recuperato lo stato iniziale.'); return initial }
  const config = normalizeLeagueConfiguration(value.config)
  if (value.config !== null && !config) warn('La configurazione della Lega non è valida e deve essere completata.')
  const total = config ? leagueOpponents(config).length : 4
  const progress = (v: unknown): LeagueProgress => {
    // Lega come mappa (9 dicembre 2026): la vittoria sui quattro Superquattro delle Sale si salva con `runId`
    // «lega-mappa-N» e non dipende dalla configurazione della vecchia schermata, che di solito non esiste.
    // Prima del 11 dicembre il ricaricamento la scartava come «non valida».
    const mapLeague = record(v) && v.status === 'completed' && typeof v.runId === 'string' && /^lega-mappa-[12]$/.test(v.runId)
    const stages = mapLeague ? MAP_LEAGUE_STAGES : total
    if (!record(v) || !['idle', 'running', 'defeated', 'completed'].includes(v.status as string)
      || !bounded(v.nextStage, 0, stages) || !bounded(v.attempt, 0, 100_000) || !Array.isArray(v.completedStages)
      || !v.completedStages.every((stage, index) => stage === index && bounded(stage, 0, stages - 1))
      || v.completedStages.length !== v.nextStage
      || (v.status !== 'idle' && (typeof v.runId !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(v.runId)))
      || (v.status === 'completed' && v.nextStage !== stages)
      || (v.status === 'running' && v.nextStage >= stages)
      || (v.status !== 'idle' && !mapLeague && leagueConfigurationProblems(config).length > 0)) {
      warn('Recuperato un progresso della Lega non valido; nessuna vittoria assegnata.')
      return emptyLeagueProgress()
    }
    return { runId: typeof v.runId === 'string' ? v.runId : null, nextStage: v.nextStage, status: v.status as LeagueProgress['status'],
      attempt: v.attempt, completedStages: [...v.completedStages] as number[], stageCompleted: v.stageCompleted === true }
  }
  const players = record(value.players) ? { 1: progress(value.players[1]), 2: progress(value.players[2]) } : initial.players
  let winner: LeagueWinner | null = null
  const candidate = value.winner
  if (candidate !== null && candidate !== undefined) {
    if (record(candidate) && (candidate.playerId === 1 || candidate.playerId === 2) && typeof candidate.name === 'string'
      && candidate.name.length <= 80 && typeof candidate.completedAt === 'string' && Number.isFinite(Date.parse(candidate.completedAt))
      && candidate.runId === players[candidate.playerId].runId && players[candidate.playerId].status === 'completed'
      && Array.isArray(candidate.team) && candidate.team.length > 0 && candidate.team.length <= 6) {
      const team = candidate.team.map(restorePokemon).filter((p): p is PokemonIstanza => p !== null)
      if (team.length === candidate.team.length) winner = { playerId: candidate.playerId, name: candidate.name, completedAt: candidate.completedAt, runId: candidate.runId as string, team }
    }
    if (!winner) warn('La proclamazione della Lega non era valida: nessun Campione assegnato.')
  }
  return { version: 1, config, players, winner }
}

export function makeLeagueBattle(config: LeagueConfiguration, progress: LeagueProgress, playerId: 1 | 2, team: PokemonIstanza[], rng = Math.random): StatoBattaglia | null {
  const trainer = leagueTrainer(config, progress.nextStage, playerId)
  const pokemonA = team.find((p) => p.hp > 0)
  if (!trainer || !pokemonA || !progress.runId) return null
  const squadraB = trainer.squadra.map((slot, index) => {
    const p: PokemonIstanza = { istanzaId: `${progress.runId}-stage-${progress.nextStage}-${index}`, specieId: slot.pokemonId,
      nome: getPokemon(slot.pokemonId)!.nome, livello: slot.livello, hp: 0, xp: 0 }
    return { ...p, hp: calcolaHPMax(p) }
  })
  const pokemonB = squadraB[0]
  return { tipo: 'PVP', pokemonA, pokemonB, squadraA: team, squadraB, hpMaxA: calcolaHPMax(pokemonA), hpMaxB: calcolaHPMax(pokemonB),
    turnoCorrente: determinaIniziativa(pokemonA.livello, pokemonB.livello, rng, pokemonA.stato?.tipo, pokemonB.stato?.tipo), luogoRitorno: 'lega',
    allenatoreId: trainer.id, leagueOpponent: trainer, leagueBattle: { runId: progress.runId, stageIndex: progress.nextStage, playerId },
    log: [`Lega · incontro ${progress.nextStage + 1}/${leagueOpponents(config, playerId).length}: ${trainer.nome}.`], evoluzioneInAttesa: null }
}

/**
 * Solo un tentativo della vecchia schermata della Lega ancora in corso blocca la campagna.
 * Dall'11 dicembre 2026 (richiesta dell'utente) il vincitore della Lega non la blocca più: la Lega è una mappa
 * normale e dopo i Superquattro si continua a muoversi (prima serviva riaprire l'app).
 */
export function isLeagueTurnLocked(league: LeagueState): boolean {
  return league.players[1].status === 'running' || league.players[2].status === 'running'
}

/** Superquattro del Database (`Allenatori_NPC`, luogo «Lega»): due squadre per ciascuno, una per giocatore. */
export interface DatabaseLeague {
  players: { 1: LeagueConfiguration['opponents']; 2: LeagueConfiguration['opponents'] }
  champion: LeagueOpponent | null
}
/**
 * Precompila la Lega dal Database (29 novembre 2026). Per ogni Superquattro la prima squadra
 * (id più basso) va al giocatore 1, la seconda al giocatore 2. Il rivale della Lega diventa il
 * Campione: lo slot dello starter scartato si risolve con `rivaleStarterId`, quindi serve che il
 * rivale abbia già ricevuto lo starter (dopo il laboratorio).
 */
export function leagueFromDatabase(trainers: readonly AllenatoreDef[], rivaleStarterId: number | null,
  resolveTeam: (trainer: AllenatoreDef, starter: number | null) => LeagueOpponent['team']): DatabaseLeague | null {
  const league = trainers.filter((trainer) => trainer.luogo === 'Lega').sort((a, b) => a.id - b.id)
  // Dal 1° dicembre 2026 i Superquattro hanno un nome proprio: le coppie seguono l'ordine degli id
  // (332–333, 334–335, …), come prima seguivano «Superquattro 1…4».
  const members = league.filter((trainer) => trainer.tipo === 'Superquattro')
  if (members.length !== 8) return null
  const stages = [0, 1, 2, 3].map((stage) => members.slice(stage * 2, stage * 2 + 2))
  const opponent = (trainer: AllenatoreDef): LeagueOpponent => ({ name: trainer.nome, team: trainer.squadra.map((slot) => ({ ...slot })) })
  const rival = league.find((trainer) => trainer.rivale)
  return {
    players: {
      1: stages.map(([first]) => opponent(first)) as LeagueConfiguration['opponents'],
      2: stages.map(([, second]) => opponent(second)) as LeagueConfiguration['opponents'],
    },
    champion: rival && rivaleStarterId !== null ? { name: rival.nome, team: resolveTeam(rival, rivaleStarterId) } : null,
  }
}
