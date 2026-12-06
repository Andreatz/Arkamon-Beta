import { useEffect, useId, useRef, type CSSProperties } from 'react'
import { GameButton } from '@/components/ui/GameButton'
import { portraitUrl } from '@/data/npcPortraits'
import { TABELLA_TIPI, efficaciaTipo } from '@data/index'
import { assetUrl } from '@/utils/assetUrl'
import type { TipoPokemon } from '@/types'
import { LAB_SPEAKERS, type LabLine } from './laboratoryLines'
import '@/interactions/interactionPopup.css'
import './labDialogue.css'

const FRAME_STYLE = { '--dialog-frame': `url("${assetUrl('/ui/dialog/frame.webp')}")` } as CSSProperties

/** Tabella dei tipi del ripasso del Professore: contro chi ogni tipo è superefficace (×1,5) e poco efficace (×0,5). */
function TypeChart() {
  const types = TABELLA_TIPI.tipi as TipoPokemon[]
  return <dl className="lab-type-chart" aria-label="Forze e debolezze dei tipi">
    {types.map((type) => {
      const strong = types.filter((other) => efficaciaTipo(type, other) > 1)
      const weak = types.filter((other) => efficaciaTipo(type, other) < 1)
      return <div key={type} className="lab-type-chart__type">
        <dt>{type}</dt>
        <dd><span data-kind="strong">Superefficace su</span> {strong.join(', ') || 'nessuno'}</dd>
        <dd><span data-kind="weak">Poco efficace su</span> {weak.join(', ') || 'nessuno'}</dd>
      </div>
    })}
  </dl>
}

/**
 * Dialogo del Prof. Arkamon nel laboratorio (5 dicembre 2026, richiesta dell'utente): stessa finestra delle
 * interazioni sulla mappa, con il ritratto di chi parla. Una battuta alla volta; l'ultima chiama `onDone`.
 */
export function LabDialogue({ lines, index, onNext, onSkip, doneLabel }: {
  lines: LabLine[]; index: number; onNext: () => void; onSkip?: () => void; doneLabel: string
}) {
  const titleId = useId()
  const next = useRef<HTMLButtonElement>(null)
  const line = lines[Math.min(index, lines.length - 1)]
  const speaker = LAB_SPEAKERS[line.speaker]
  const last = index >= lines.length - 1
  useEffect(() => { next.current?.focus() }, [index])
  return <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="interaction-popup lab-dialogue" style={FRAME_STYLE} data-lab-line={index}>
    <div className="interaction-popup-scrim" aria-hidden="true" />
    <div className="interaction-popup-stage" data-portrait={speaker.portrait ? 'true' : undefined}>
      {speaker.portrait && <img key={line.speaker} className="interaction-popup-portrait" src={portraitUrl(speaker.portrait)} alt="" aria-hidden="true" draggable={false} />}
      <section className="interaction-popup-box" aria-labelledby={titleId}>
        <img className="interaction-popup-gem" data-edge="top" src={assetUrl('/ui/dialog/gem-top.webp')} alt="" aria-hidden="true" draggable={false} />
        <img className="interaction-popup-gem" data-edge="bottom" src={assetUrl('/ui/dialog/gem-bottom.webp')} alt="" aria-hidden="true" draggable={false} />
        <header className="interaction-popup-head">
          <div className="interaction-popup-heading">
            <span className="interaction-popup-place">Laboratorio di Pordenone</span>
            <h2 id={titleId}>{speaker.name}</h2>
          </div>
          <span className="interaction-popup-count">{index + 1} / {lines.length}</span>
        </header>
        <div className="interaction-popup-body">
          <p key={index} className="interaction-popup-text" data-narration={line.speaker === 'narratore' || undefined} aria-live="polite">{line.text}</p>
          {line.typeChart && <TypeChart />}
        </div>
        <footer className="interaction-popup-actions">
          <GameButton ref={next} tone="primary" onClick={onNext}>{last ? doneLabel : 'Avanti'}</GameButton>
          {onSkip && !last && <GameButton onClick={onSkip}>Salta</GameButton>}
        </footer>
      </section>
    </div>
  </div>
}
