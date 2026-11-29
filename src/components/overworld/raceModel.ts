import { collectedGymCount } from '@/interactions/runtime'
import { deriveArkadexProgress, type ArkadexProgress, type ArkadexSnapshot } from '@/arkadex/arkadexModel'
import type { StatoGiocatore } from '@/types'

/** Corsa fra i due giocatori (29 novembre 2026): tre misure lette dal salvataggio, nessuna regola nuova. */
export interface RaceMetric {
  key: 'medals' | 'arkadex' | 'level'
  label: string
  values: [number, number]
  /** Testo dei valori, ad esempio «5/8». */
  text: [string, string]
  /** Quota del giocatore 1 sulla barra (0–1); 0,5 a pari merito. */
  share: number
}

type RacePlayer = Pick<StatoGiocatore, 'squadra' | 'deposito' | 'allenatoriSconfitti'>
export interface RaceState extends ArkadexSnapshot {
  giocatore1: RacePlayer
  giocatore2: RacePlayer
  arkadex: ArkadexProgress
}

function averageLevel(player: Pick<StatoGiocatore, 'squadra'>): number {
  if (!player.squadra.length) return 0
  return Math.round(player.squadra.reduce((sum, pokemon) => sum + pokemon.livello, 0) / player.squadra.length)
}

function share(a: number, b: number): number {
  return a + b > 0 ? a / (a + b) : 0.5
}

export function raceMetrics(state: RaceState): RaceMetric[] {
  const progress = deriveArkadexProgress(state.arkadex, state)
  const medals: [number, number] = [collectedGymCount(state.giocatore1), collectedGymCount(state.giocatore2)]
  const caught: [number, number] = [progress.caught1.length, progress.caught2.length]
  const levels: [number, number] = [averageLevel(state.giocatore1), averageLevel(state.giocatore2)]
  return [
    { key: 'medals', label: 'Medaglie', values: medals, text: [`${medals[0]}/8`, `${medals[1]}/8`], share: share(...medals) },
    { key: 'arkadex', label: 'Arkadex', values: caught, text: [`${caught[0]}`, `${caught[1]}`], share: share(...caught) },
    { key: 'level', label: 'Livello medio', values: levels, text: [levels[0] ? `Lv ${levels[0]}` : '—', levels[1] ? `Lv ${levels[1]}` : '—'], share: share(...levels) },
  ]
}

/** Chi è avanti: conta le misure vinte, a parità le medaglie decidono. */
export function raceLeader(metrics: readonly RaceMetric[]): 1 | 2 | null {
  let score = 0
  for (const metric of metrics) score += Math.sign(metric.values[0] - metric.values[1])
  if (score) return score > 0 ? 1 : 2
  const medals = metrics.find((metric) => metric.key === 'medals')
  if (medals && medals.values[0] !== medals.values[1]) return medals.values[0] > medals.values[1] ? 1 : 2
  return null
}
