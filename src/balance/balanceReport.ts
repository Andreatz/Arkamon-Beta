import { POKEMON_BASE, squadraAllenatore, stadioPerLivello } from '@/data'
import { pesoCategoria } from '@/engine/encounters'
import { creaIstanza } from '@/engine/pokemonFactory'
import { TEAM_LEVEL_GAP } from '@/engine/teamLevelCap'
import type { AllenatoreDef, IncontroSelvatico, PokemonIstanza } from '@/types'
import { seededRng, simulateBattle, type Rng } from './battleSimulator'

/**
 * Banco di prova del bilanciamento (punto 11).
 *
 * 1. Ordina i luoghi per livello minimo (allenatori e selvatici): è l'ordine di viaggio atteso.
 * 2. Fa avanzare un giocatore modello: cattura nei cespugli finché la squadra ha posto,
 *    sostituisce il membro più basso con catture più forti, altrimenti sconfigge il selvatico;
 *    ogni KO (selvatico o allenatore) dà un livello al membro più basso, come un allenamento bilanciato.
 * 3. Per ogni allenatore stima, con il motore reale, la probabilità di vittoria della squadra
 *    stimata in quel momento e il livello uniforme minimo che porta la vittoria al bersaglio.
 *
 * Il giocatore modello affronta tutti gli allenatori del luogo; della Lega solo i Superquattro
 * del giocatore 1 (id più bassi, stessa regola del precompilatore) e il Campione.
 */

export const STARTERS = [1, 5, 9] as const

export interface BalanceOptions {
  /** Lotte per ogni stima. */
  runs: number
  /** Probabilità di vittoria richiesta per il livello consigliato. */
  target: number
  seed: number
}

export const DEFAULT_BALANCE_OPTIONS: BalanceOptions = { runs: 240, target: 0.7, seed: 20261129 }

export interface ProgressionStep {
  location: string
  trainers: AllenatoreDef[]
  bushes: { bush: string; entries: IncontroSelvatico[] }[]
  key: number
}

const TRAINER_ORDER: Record<string, number> = { NPC: 0, PVP: 1, Capopalestra: 2, Superquattro: 3, Campione: 4 }

const START_LOCATION = 'Venezia'
/** Il rivale nella Lega è il Campione: chiude sempre la serie. */
function trainerRank(trainer: AllenatoreDef): number {
  return trainer.rivale && trainer.luogo.startsWith('Lega') ? TRAINER_ORDER.Campione : TRAINER_ORDER[trainer.tipo] ?? 0
}

function trainerLevels(trainer: AllenatoreDef) {
  const levels = trainer.squadra.map((slot) => slot.livello)
  return { min: Math.min(...levels), max: Math.max(...levels), mean: levels.reduce((a, b) => a + b, 0) / levels.length }
}

/** Luoghi in ordine di livello; la Lega chiude sempre il viaggio. */
export function progressionOrder(trainers: readonly AllenatoreDef[], encounters: readonly IncontroSelvatico[]): ProgressionStep[] {
  const steps = new Map<string, ProgressionStep>()
  const step = (location: string) => {
    let current = steps.get(location)
    if (!current) steps.set(location, current = { location, trainers: [], bushes: [], key: Infinity })
    return current
  }
  for (const trainer of trainers) {
    if (!trainer.squadra.length) continue
    step(trainer.luogo).trainers.push(trainer)
  }
  for (const entry of encounters) {
    const current = step(entry.luogo)
    let bush = current.bushes.find((candidate) => candidate.bush === entry.cespuglio)
    if (!bush) current.bushes.push(bush = { bush: entry.cespuglio, entries: [] })
    bush.entries.push(entry)
  }
  const list = [...steps.values()]
  for (const current of list) {
    const trainerMin = Math.min(...current.trainers.map((trainer) => trainerLevels(trainer).min))
    const wildMin = Math.min(...current.bushes.flatMap((bush) => bush.entries.map((entry) => entry.livelloMin)))
    // La chiave secondaria fa precedere a parità il luogo con allenatori.
    current.key = Math.min(trainerMin, wildMin) + (Number.isFinite(trainerMin) ? 0 : 0.5)
    // Venezia è la prima città dopo il laboratorio; la Lega chiude il viaggio.
    if (current.location === START_LOCATION) current.key = -1
    if (current.location.startsWith('Lega')) current.key = 1000
    current.trainers.sort((a, b) => trainerRank(a) - trainerRank(b)
      || trainerLevels(a).max - trainerLevels(b).max || a.id - b.id)
  }
  return list.sort((a, b) => a.key - b.key || a.location.localeCompare(b.location))
}

/**
 * Allenatori affrontati dal giocatore 1. Nella Lega i Superquattro vanno a coppie per id (332–333,
 * 334–335, …): quello con id più basso di ogni coppia è del giocatore 1, come nel precompilatore
 * della Lega. Dal 1° dicembre 2026 hanno nomi propri, quindi le coppie non si riconoscono dal nome.
 */
export function playerOneTrainers(step: ProgressionStep): AllenatoreDef[] {
  const members = step.trainers.filter((trainer) => trainer.tipo === 'Superquattro').map((trainer) => trainer.id).sort((a, b) => a - b)
  const playerOne = new Set(members.filter((_, index) => index % 2 === 0))
  return step.trainers.filter((trainer) => trainer.tipo !== 'Superquattro' || playerOne.has(trainer.id))
}

interface Member { species: number; level: number }

function pickWeighted(entries: readonly IncontroSelvatico[], rng: Rng): IncontroSelvatico {
  const total = entries.reduce((sum, entry) => sum + pesoCategoria(entry.probabilita), 0)
  let roll = rng() * total
  for (const entry of entries) {
    roll -= pesoCategoria(entry.probabilita)
    if (roll < 0) return entry
  }
  return entries[entries.length - 1]
}

let instanceSequence = 0
function instance(species: number, level: number): PokemonIstanza {
  const created = creaIstanza(stadioPerLivello(species, level), level, { nextId: () => `sim-${++instanceSequence}` })
  if (!created) throw new Error(`Specie ${species} assente dal Database.`)
  return created
}

export function teamFromMembers(members: readonly Member[]): PokemonIstanza[] {
  return members.map((member) => instance(member.species, member.level))
}

export function trainerTeam(trainer: AllenatoreDef, rivalStarter: number): PokemonIstanza[] {
  return squadraAllenatore(trainer, rivalStarter).map((slot) => instance(slot.pokemonId, slot.livello))
}

/** Forma base: le catture entrano allo stadio adatto al livello. */
function baseSpecies(id: number): number {
  let current = id
  for (let guard = 0; guard < 4; guard++) {
    const previous = POKEMON_BASE.find((species) => species.evoluzioneId === current)
    if (!previous) break
    current = previous.id
  }
  return current
}

function levelSummary(members: readonly Member[]) {
  const levels = members.map((member) => member.level)
  return {
    size: members.length,
    min: Math.min(...levels),
    max: Math.max(...levels),
    mean: Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10,
  }
}

/** Un livello al membro più basso: mantiene la fascia di livelli della squadra. */
function award(members: Member[], knockouts: number) {
  for (let index = 0; index < knockouts; index++) {
    const lowest = members.reduce((best, member) => (member.level < best.level ? member : best), members[0])
    if (lowest.level < 100) lowest.level += 1
  }
}

export function winRate(teamFactory: (rng: Rng) => PokemonIstanza[], opponent: (rng: Rng) => PokemonIstanza[], runs: number, seed: number): number {
  const rng = seededRng(seed)
  let wins = 0
  for (let run = 0; run < runs; run++) {
    if (simulateBattle(teamFactory(rng), opponent(rng), rng).winner === 'A') wins += 1
  }
  return wins / runs
}

/** Livello uniforme minimo con vittoria ≥ target; ricerca binaria con numeri casuali comuni. */
export function recommendedLevel(
  teamAtLevel: (level: number, rng: Rng) => PokemonIstanza[],
  opponent: (rng: Rng) => PokemonIstanza[],
  options: BalanceOptions,
  seed: number,
): { level: number; rate: number } {
  let low = 5, high = 100
  let best = { level: 100, rate: winRate((rng) => teamAtLevel(100, rng), opponent, options.runs, seed) }
  if (best.rate < options.target) return { level: 101, rate: best.rate }
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    const rate = winRate((rng) => teamAtLevel(middle, rng), opponent, options.runs, seed)
    if (rate >= options.target) { high = middle; best = { level: middle, rate } } else low = middle + 1
  }
  return best
}

export type Scenario = 'completo' | 'essenziale'
export const SCENARIOS: readonly Scenario[] = ['completo', 'essenziale']

/** Essenziale: soltanto cespugli, Capipalestra e Lega. Completo: ogni allenatore del luogo. */
export function facedIn(scenario: Scenario, trainer: AllenatoreDef): boolean {
  return scenario === 'completo' || trainer.tipo === 'Capopalestra' || trainer.luogo.startsWith('Lega')
}

type TeamSummary = ReturnType<typeof levelSummary>

export interface TrainerEstimate {
  playerTeam: TeamSummary
  winRate: number
  verdict: 'muro' | 'duro' | 'equo' | 'facile'
}

export interface TrainerBalance {
  id: number
  name: string
  location: string
  kind: string
  teamLevels: { min: number; max: number }
  teamSize: number
  /** Livello uniforme minimo per vincere almeno il bersaglio (101 = nemmeno al 100). */
  recommendedLevel: number
  recommendedRate: number
  /** Livello consigliato meno il livello massimo dell'allenatore: la difficoltà intrinseca della squadra. */
  margin: number
  /**
   * Solo per le sfide dello scenario essenziale: quota dei livelli in più dello scenario completo
   * che serve per arrivare al livello consigliato (0 = bastano cespugli e palestre, 1 = serve tutto).
   */
  optionalShare?: number
  estimates: Partial<Record<Scenario, TrainerEstimate>>
}

export interface LocationBalance {
  location: string
  trainerLevels: { min: number; max: number } | null
  wildLevels: { min: number; max: number } | null
  bushes: number
  scenarios: Record<Scenario, { knockouts: number; cumulative: number; arrival: TeamSummary; departure: TeamSummary }>
}

export interface BalanceReport {
  options: BalanceOptions
  locations: LocationBalance[]
  trainers: TrainerBalance[]
}

export function verdictFor(rate: number): TrainerEstimate['verdict'] {
  if (rate < 0.4) return 'muro'
  if (rate < 0.65) return 'duro'
  if (rate < 0.97) return 'equo'
  return 'facile'
}

interface ProgressionTrace {
  locations: Map<string, LocationBalance['scenarios'][Scenario]>
  snapshots: Map<number, Member[]>
  pool: Map<number, number[]>
}

type ProgressionEvent =
  | { kind: 'bush'; location: string; key: number; entries: IncontroSelvatico[] }
  | { kind: 'trainer'; location: string; key: number; trainer: AllenatoreDef }

/**
 * Le tappe in ordine di livello, evento per evento: un giocatore torna indietro quando serve,
 * per cui una palestra si affronta quando il suo livello è in linea con il resto del viaggio.
 * A pari livello i cespugli vengono prima (catture), poi NPC, PvP e Capopalestra; la Lega chiude.
 */
export function progressionEvents(steps: readonly ProgressionStep[]): ProgressionEvent[] {
  const events: ProgressionEvent[] = []
  for (const step of steps) {
    for (const bush of step.bushes) {
      events.push({ kind: 'bush', location: step.location, key: Math.min(...bush.entries.map((entry) => entry.livelloMin)), entries: bush.entries })
    }
    for (const trainer of playerOneTrainers(step)) {
      const lega = step.location.startsWith('Lega')
      events.push({ kind: 'trainer', location: step.location, key: (lega ? 1000 : 0) + trainerLevels(trainer).max + trainerRank(trainer) / 10 + 0.05, trainer })
    }
  }
  return events.sort((a, b) => a.key - b.key)
}

/** Fa viaggiare il giocatore modello in uno scenario e registra la squadra prima di ogni sfida. */
export function traceProgression(steps: readonly ProgressionStep[], scenario: Scenario, seed: number): ProgressionTrace {
  const rng = seededRng(seed)
  const members: Member[] = [{ species: STARTERS[0], level: 5 }]
  const pool = new Set<number>()
  const trace: ProgressionTrace = { locations: new Map(), snapshots: new Map(), pool: new Map() }
  const fits = (levels: number[]) => Math.max(...levels) - Math.min(...levels) <= TEAM_LEVEL_GAP
  let cumulative = 0
  const visit = (location: string) => {
    let entry = trace.locations.get(location)
    if (!entry) trace.locations.set(location, entry = { knockouts: 0, cumulative, arrival: levelSummary(members), departure: levelSummary(members) })
    return entry
  }
  const knockout = (location: string, count: number) => {
    award(members, count)
    cumulative += count
    visit(location).knockouts += count
  }
  for (const event of progressionEvents(steps)) {
    const entryLocation = visit(event.location)
    if (event.kind === 'bush') {
      const entry = pickWeighted(event.entries, rng)
      const level = Math.round((entry.livelloMin + entry.livelloMax) / 2)
      const species = baseSpecies(entry.pokemonId)
      pool.add(species)
      const lowest = Math.min(...members.map((member) => member.level))
      const lowestIndex = members.findIndex((member) => member.level === lowest)
      const rest = members.filter((_, index) => index !== lowestIndex).map((member) => member.level)
      if (members.length < 6 && fits([...members.map((member) => member.level), level])) members.push({ species, level })
      else if (level > lowest + 1 && fits([...rest, level])) members[lowestIndex] = { species, level }
      else knockout(event.location, 1)
    } else if (facedIn(scenario, event.trainer)) {
      trace.snapshots.set(event.trainer.id, members.map((member) => ({ ...member })))
      trace.pool.set(event.trainer.id, [...pool])
      knockout(event.location, event.trainer.squadra.length)
    }
    entryLocation.cumulative = cumulative
    entryLocation.departure = levelSummary(members)
  }
  return trace
}

export function buildBalanceReport(
  trainers: readonly AllenatoreDef[],
  encounters: readonly IncontroSelvatico[],
  options: BalanceOptions = DEFAULT_BALANCE_OPTIONS,
  onProgress?: (done: number, total: number) => void,
): BalanceReport {
  const playerStarter = STARTERS[0]
  const rivalStarter = STARTERS[1]
  const steps = progressionOrder(trainers, encounters)
  const traces = Object.fromEntries(SCENARIOS.map((scenario) => [scenario, traceProgression(steps, scenario, options.seed)])) as Record<Scenario, ProgressionTrace>
  const stepByLocation = new Map(steps.map((step) => [step.location, step]))
  const faced = progressionEvents(steps).flatMap((event) => event.kind === 'trainer' ? [{ step: stepByLocation.get(event.location)!, trainer: event.trainer }] : [])
  const results: TrainerBalance[] = []

  for (const { step, trainer } of faced) {
    const opponent = () => trainerTeam(trainer, rivalStarter)
    const seed = options.seed + trainer.id * 7919
    const estimates: TrainerBalance['estimates'] = {}
    for (const scenario of SCENARIOS) {
      const snapshot = traces[scenario].snapshots.get(trainer.id)
      if (!snapshot) continue
      const rate = winRate(() => teamFromMembers(snapshot), opponent, options.runs, seed)
      estimates[scenario] = { playerTeam: levelSummary(snapshot), winRate: rate, verdict: verdictFor(rate) }
    }
    const reference = traces.completo.snapshots.get(trainer.id)!
    const candidates = [...(traces.completo.pool.get(trainer.id) ?? []), playerStarter]
    const uniform = (level: number, random: Rng) => {
      const team: Member[] = [{ species: playerStarter, level }]
      while (team.length < reference.length) team.push({ species: candidates[Math.floor(random() * candidates.length)], level })
      return teamFromMembers(team)
    }
    const recommended = recommendedLevel(uniform, opponent, options, seed + 1)
    const levels = trainerLevels(trainer)
    const sum = (members: Member[] | undefined) => (members ?? []).reduce((total, member) => total + member.level, 0)
    const essential = traces.essenziale.snapshots.get(trainer.id)
    const extra = sum(reference) - sum(essential)
    const needed = recommended.level * (essential?.length ?? 0) - sum(essential)
    const optionalShare = essential ? (needed <= 0 ? 0 : extra > 0 ? Math.round((needed / extra) * 100) / 100 : Infinity) : undefined
    results.push({
      id: trainer.id,
      name: trainer.nome,
      location: step.location,
      kind: trainer.rivale && step.location.startsWith('Lega') ? 'Campione' : trainer.tipo,
      teamLevels: { min: levels.min, max: levels.max },
      teamSize: trainer.squadra.length,
      recommendedLevel: recommended.level,
      recommendedRate: recommended.rate,
      margin: recommended.level - levels.max,
      ...(optionalShare !== undefined ? { optionalShare } : {}),
      estimates,
    })
    onProgress?.(results.length, faced.length)
  }

  // Luoghi nell'ordine della prima visita dello scenario completo.
  const locations: LocationBalance[] = [...traces.completo.locations.keys()].map((location) => stepByLocation.get(location)!).map((step) => {
    const trainerLevelList = step.trainers.flatMap((trainer) => trainer.squadra.map((slot) => slot.livello))
    const wildLevelList = step.bushes.flatMap((bush) => bush.entries.flatMap((entry) => [entry.livelloMin, entry.livelloMax]))
    return {
      location: step.location,
      trainerLevels: trainerLevelList.length ? { min: Math.min(...trainerLevelList), max: Math.max(...trainerLevelList) } : null,
      wildLevels: wildLevelList.length ? { min: Math.min(...wildLevelList), max: Math.max(...wildLevelList) } : null,
      bushes: step.bushes.length,
      scenarios: Object.fromEntries(SCENARIOS.map((scenario) => [scenario, traces[scenario].locations.get(step.location) ?? traces.completo.locations.get(step.location)!])) as LocationBalance['scenarios'],
    }
  })
  return { options, locations, trainers: results }
}

const VERDICT_LABEL: Record<TrainerEstimate['verdict'], string> = {
  muro: '🔴 muro', duro: '🟠 duro', equo: '🟢 equo', facile: '⚪ facile',
}

const percent = (value: number) => `${Math.round(value * 100)}%`
const range = (value: { min: number; max: number } | null) => (value ? (value.min === value.max ? `${value.min}` : `${value.min}–${value.max}`) : '—')
const label = (location: string) => location.replace(/_/g, ' ')
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`)
const recommendedText = (trainer: TrainerBalance) => (trainer.recommendedLevel > 100 ? '>100' : `${trainer.recommendedLevel}`)
const estimateText = (estimate: TrainerEstimate | undefined) => (estimate
  ? `${estimate.playerTeam.size} × Lv ${range(estimate.playerTeam)} · ${percent(estimate.winRate)} ${VERDICT_LABEL[estimate.verdict]}` : '—')

export function renderBalanceMarkdown(report: BalanceReport, date: string): string {
  const { options } = report
  const lines: string[] = []
  const count = (scenario: Scenario, verdict: TrainerEstimate['verdict']) => report.trainers.filter((trainer) => trainer.estimates[scenario]?.verdict === verdict).length
  lines.push(`# Bilanciamento — banco di prova (${date})`, '')
  lines.push('Rapporto generato da `npm run balance:report` (`src/balance/`) sui dati del Database. Ogni lotta usa il motore reale:',
    'iniziativa, ordine dei round, stati, usi delle mosse, cure, KO e livelli guadagnati in battaglia. Il JSON con tutti i numeri è accanto a questo file.', '')
  lines.push('## Metodo', '')
  lines.push(`- ${options.runs} lotte per stima, seme ${options.seed}; bersaglio del livello consigliato: ${percent(options.target)} di vittorie.`)
  lines.push('- Ordine di viaggio: ogni cespuglio e ogni allenatore è una tappa, in ordine di livello (il giocatore torna indietro quando serve, per cui una palestra si affronta quando il suo livello è in linea con il resto). A pari livello prima i cespugli, poi NPC, PvP e Capopalestra; la Lega chiude il viaggio. La tabella dei luoghi segue l\'ordine della prima visita.')
  lines.push(`- Giocatore modello (giocatore 1, starter Vyrath; il rivale ha Darklaw): in ogni cespuglio cattura se la squadra ha posto e resta nella fascia di ${TEAM_LEVEL_GAP} livelli, sostituisce il membro più basso con una cattura più forte, altrimenti sconfigge il selvatico. Ogni KO dà un livello al membro più basso (allenamento bilanciato).`)
  lines.push('- Due scenari. **Completo**: affronta ogni allenatore del luogo, prima gli NPC e i PvP, poi il Capopalestra. **Essenziale**: solo cespugli, Capipalestra e Lega. Nella Lega affronta i Superquattro con id più basso (giocatore 1) e il Campione.')
  lines.push('- «Vittoria»: la squadra stimata in quel momento contro la squadra reale dell\'allenatore. «Livello consigliato»: livello uniforme minimo di una squadra della stessa taglia (starter più specie catturabili fino a lì) che vince almeno il bersaglio. «Margine» = consigliato − livello massimo dell\'allenatore: sopra +2 la squadra è forte per il suo livello.')
  lines.push('- Semplificazioni: il giocatore sceglie le mosse con la stessa IA dell\'avversario e non usa Suprema, oggetti o Boost; i PvP sono giocati dall\'IA; nessuna evoluzione a metà lotta; ogni cattura riesce. Ogni lotta parte a HP pieni, come da regola di fine battaglia. Le vittorie sono quindi prudenti: un giocatore attento fa meglio.')
  lines.push('- Giudizio: 🔴 muro sotto il 40% · 🟠 duro 40–64% · 🟢 equo 65–96% · ⚪ facile dal 97%.', '')

  lines.push('## In sintesi', '')
  for (const scenario of SCENARIOS) {
    const faced = report.trainers.filter((trainer) => trainer.estimates[scenario]).length
    lines.push(`- Scenario ${scenario}: ${faced} sfide; muri ${count(scenario, 'muro')}, dure ${count(scenario, 'duro')}, eque ${count(scenario, 'equo')}, facili ${count(scenario, 'facile')}.`)
  }
  const hardest = (scenario: Scenario) => report.trainers.filter((trainer) => (trainer.estimates[scenario]?.winRate ?? 1) < 0.65)
    .sort((a, b) => a.estimates[scenario]!.winRate - b.estimates[scenario]!.winRate)
  const gates = report.trainers.filter((trainer) => trainer.optionalShare !== undefined)
  if (gates.length) {
    lines.push('- Palestre e Lega: quota dei KO opzionali (allenatori fuori dalle palestre) che serve per arrivare al livello consigliato. Oltre il 100% nemmeno battendo tutti si arriva al livello consigliato; vicino allo 0% bastano cespugli e palestre.')
    for (const trainer of gates) {
      const share = trainer.optionalShare!
      lines.push(`  - ${trainer.name} (${label(trainer.location)}, Lv ${range(trainer.teamLevels)}): consigliato Lv ${recommendedText(trainer)}; servono ${Number.isFinite(share) ? percent(share) : 'più KO di quelli disponibili'}; vittoria nello scenario completo ${percent(trainer.estimates.completo?.winRate ?? 0)}.`)
    }
  }
  for (const scenario of ['completo'] as const) {
    const list = hardest(scenario)
    if (!list.length) continue
    lines.push(`- Sfide sotto il 65% nello scenario ${scenario}:`)
    for (const trainer of list) {
      const estimate = trainer.estimates[scenario]!
      lines.push(`  - ${trainer.name} (${label(trainer.location)}, ${trainer.kind}, ${trainer.teamSize} × Lv ${range(trainer.teamLevels)}): ${percent(estimate.winRate)} con squadra media Lv ${estimate.playerTeam.mean}; consigliato Lv ${recommendedText(trainer)}.`)
    }
  }
  const strong = report.trainers.filter((trainer) => trainer.margin >= 3).sort((a, b) => b.margin - a.margin)
  if (strong.length) {
    lines.push('- Squadre forti per il loro livello (margine ≥ +3):')
    for (const trainer of strong) lines.push(`  - ${trainer.name} (${label(trainer.location)}): Lv ${range(trainer.teamLevels)}, consigliato ${recommendedText(trainer)} (${signed(trainer.margin)}).`)
  }
  const capped = report.locations.find((location) => location.scenarios.completo.departure.mean >= 100)
  if (capped) lines.push(`- Nello scenario completo la squadra arriva a Lv 100 già a ${label(capped.location)}: 1 KO = 1 livello e la somma dei KO disponibili (${report.locations[report.locations.length - 1].scenarios.completo.cumulative}) supera di molto quella che serve.`)
  lines.push('')

  lines.push('## Curva dei livelli per luogo', '')
  lines.push('| Luogo | Allenatori Lv | Selvatici Lv | Cespugli | Completo: KO cumulati | Completo: squadra all\'arrivo → partenza | Essenziale: KO cumulati | Essenziale: squadra all\'arrivo → partenza |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |')
  const team = (summary: TeamSummary) => `${summary.size} × ${range(summary)}`
  for (const location of report.locations) {
    const full = location.scenarios.completo, essential = location.scenarios.essenziale
    lines.push(`| ${label(location.location)} | ${range(location.trainerLevels)} | ${range(location.wildLevels)} | ${location.bushes} | ${full.knockouts} | ${team(full.arrival)} → ${team(full.departure)} | ${essential.knockouts} | ${team(essential.arrival)} → ${team(essential.departure)} |`)
  }
  lines.push('')

  lines.push('## Allenatori', '')
  lines.push('| Luogo | Allenatore | Tipo | Squadra | Consigliato (margine) | Completo | Essenziale |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- |')
  for (const trainer of report.trainers) {
    lines.push(`| ${label(trainer.location)} | ${trainer.name} (${trainer.id}) | ${trainer.kind} | ${trainer.teamSize} × Lv ${range(trainer.teamLevels)} | ${recommendedText(trainer)} (${signed(trainer.margin)}) | ${estimateText(trainer.estimates.completo)} | ${estimateText(trainer.estimates.essenziale)} |`)
  }
  lines.push('')
  return lines.join('\n')
}
