import { MinimizeButton } from '@/components/map/PanelCollapse'
import { useMemo } from 'react'
import { useGameStore } from '@/store/gameStore'
import { raceLeader, raceMetrics } from './raceModel'
import './raceBar.css'

/**
 * Corsa fra i due giocatori (29 novembre 2026): medaglie, Arkadex e livello medio a confronto.
 * Ogni barra è divisa fra G1 (a sinistra) e G2 (a destra), in proporzione ai valori.
 */
export function RaceBar({ className = '', onMinimize }: { className?: string; onMinimize?: () => void }) {
  const giocatore1 = useGameStore((s) => s.giocatore1)
  const giocatore2 = useGameStore((s) => s.giocatore2)
  const arkadex = useGameStore((s) => s.arkadex)
  const battaglia = useGameStore((s) => s.battaglia)
  const giocatoreAttivo = useGameStore((s) => s.giocatoreAttivo)
  const metrics = useMemo(() => raceMetrics({ giocatore1, giocatore2, arkadex, battaglia, giocatoreAttivo }),
    [giocatore1, giocatore2, arkadex, battaglia, giocatoreAttivo])
  const leader = raceLeader(metrics)
  const name = (id: 1 | 2) => (id === 1 ? giocatore1.nome : giocatore2.nome) || `Giocatore ${id}`
  return <section className={`race-bar ${className}`} aria-label="Corsa fra i giocatori" data-race-leader={leader ?? 'pari'}>
    {onMinimize && <MinimizeButton label="testa a testa" onClick={onMinimize} />}
    <header className="race-bar-head">
      <span className="race-bar-player" data-player="1">{name(1)}</span>
      <span className="race-bar-title">{leader ? `In testa: G${leader}` : 'Testa a testa'}</span>
      <span className="race-bar-player" data-player="2">{name(2)}</span>
    </header>
    <dl className="race-bar-metrics">
      {metrics.map((metric) => <div key={metric.key} className="race-bar-metric" data-race-metric={metric.key}>
        <dt>{metric.label}</dt>
        <dd>
          <span className="race-bar-value" data-player="1">{metric.text[0]}</span>
          <span className="race-bar-track" role="img" aria-label={`${metric.label}: ${name(1)} ${metric.text[0]}, ${name(2)} ${metric.text[1]}`}>
            <span className="race-bar-fill" data-player="1" style={{ width: `${Math.round(metric.share * 100)}%` }} />
            <span className="race-bar-fill" data-player="2" style={{ width: `${100 - Math.round(metric.share * 100)}%` }} />
          </span>
          <span className="race-bar-value" data-player="2">{metric.text[1]}</span>
        </dd>
      </div>)}
    </dl>
  </section>
}
