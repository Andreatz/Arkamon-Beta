import { getShopItem } from '@/shop/catalog'
import { useEffect, useState } from 'react'
import { useGameStore } from '@/store/gameStore'
import { useInteractionStore } from './interactionStore'
import { interactionRequirementMessage, isInteractionComplete } from './runtime'
import { interactionTrigger } from './types'
import { placeLabel } from '@/utils/placeLabel'
import './interactions.css'
import { openPlayerUi } from '@/player-ui/navigation'
import { GameButton } from '@/components/ui/GameButton'
import { LineIcon } from '@/ui-system/LineIcon'
import { interactionPortrait, portraitUrl } from '@/data/npcPortraits'

/** Icona del tipo di interazione nella scheda. */
const INTERACTION_ICONS: Record<string, string> = {
  trainer: 'icon-challenges', bush: 'category-capture', encounter: 'category-capture', shop: 'icon-shop', heal: 'category-heal',
  travel: 'icon-map', check: 'category-status', penalty: 'icon-bag', hold: 'icon-options',
}

export function ConfiguredInteractionPanel({ mapId, nodeId, inputBlocked = false, onShopOpened }: { mapId: string; nodeId: string; inputBlocked?: boolean; onShopOpened?: () => void }) {
  const definitions = useInteractionStore((s) => s.interactions)
  const playerId = useGameStore((s) => s.giocatoreAttivo)
  const player1 = useGameStore((s) => s.giocatore1)
  const player2 = useGameStore((s) => s.giocatore2)
  const progress = useGameStore((s) => s.interactionProgress)
  const turn = useGameStore((s) => s.turnoOverworld)
  const battle = useGameStore((s) => s.battaglia)
  const execute = useGameStore((s) => s.eseguiInterazioneConfigurata)
  const [message, setMessage] = useState('')
  useEffect(() => setMessage(''), [playerId, mapId, nodeId])
  const state = { giocatore1: player1, giocatore2: player2, interactionProgress: progress }
  const onPoint = definitions.filter((entry) => entry.mapId === mapId && entry.nodeId === nodeId && entry.enabled)
  // Gli eventi all'arrivo partono da soli: qui restano solo le attività da avviare col comando.
  const available = onPoint.filter((entry) => interactionTrigger(entry) === 'interact')
  const arrivals = onPoint.length - available.length
  return <div className="configured-interactions">
    {!available.length && <p className="configured-interactions-empty">{arrivals ? 'Su questo pallino ci sono solo eventi che partono da soli.' : 'Non ci sono interazioni definite su questo pallino.'}</p>}
    {available.map((entry) => {
      const owner = playerId === 1 ? player1 : player2
      const explored = entry.action.kind === 'bush' && (owner.cespugliVisitati.has(`${entry.mapId}:${entry.action.bush}`) || isInteractionComplete(progress, entry, playerId))
      const scent = explored && (owner.inventario['special-scent'] ?? 0) > 0
      const done = !scent && !entry.repeatable && (explored || isInteractionComplete(progress, entry, playerId))
      const requirement = interactionRequirementMessage(state, entry, playerId)
      const disabled = inputBlocked || !!battle || !!progress.pendingBattle || done || !!requirement || turn.giocatoreAttivo !== playerId || turn.azioniRimaste <= 0
      const resources = (value: typeof entry.reward) => [value.coins ? `${value.coins} monete` : '',
        ...Object.entries(value.items).filter(([, quantity]) => (quantity ?? 0) > 0).map(([id, quantity]) => `${quantity} ${getShopItem(id)?.name ?? id}`)].filter(Boolean).join(' e ')
      const reward = resources(entry.reward)
      const cost = resources(entry.cost)
      const encounter = ['trainer', 'bush', 'encounter'].includes(entry.action.kind)
      return <article key={entry.id} className="configured-interaction" data-kind={entry.action.kind}>
        {(() => {
          // Ritratto dell'NPC (4 dicembre 2026) al posto dell'icona del tipo, quando c'è.
          const portrait = interactionPortrait(entry)
          return portrait
            ? <img className="configured-interaction-portrait" src={portraitUrl(portrait)} alt="" aria-hidden="true" draggable={false} />
            : <span className="configured-interaction-icon" aria-hidden="true"><LineIcon id={INTERACTION_ICONS[entry.action.kind] ?? 'icon-activity'} /></span>
        })()}
        <h3>{entry.title}</h3>
        {entry.dialogue && <p className="configured-interaction-dialogue">{entry.dialogue}</p>}
        <div className="configured-interaction-meta">
          <span>{entry.scope === 'shared' ? 'Una volta per la partita: il premio va a chi la completa' : 'Ogni giocatore la completa per conto suo'}</span>
          {entry.repeatable && <span>Ripetibile</span>}
          {cost && <span data-kind="cost">Costo: {cost}</span>}
          {entry.action.kind === 'check' && <span data-kind="check">Prova: d{entry.action.die} ≥ {entry.action.target}</span>}
          {entry.action.kind === 'travel' && <span>Destinazione: {placeLabel(entry.action.mapId)}</span>}
          {entry.action.kind === 'hold' && <span data-kind="cost">Fermo: {entry.action.turns === 1 ? '1 turno' : `${entry.action.turns} turni`}</span>}
          {reward && <span data-kind="reward">Ricompensa: {reward}{encounter ? ' (dopo vittoria o cattura)' : ''}</span>}
        </div>
        {requirement && <p className="configured-interaction-requirement">{requirement}</p>}
        <div className="configured-interaction-action"><GameButton tone="primary" disabled={disabled} onClick={() => {
          const result = execute(playerId, entry.id)
          setMessage(result.message)
          if (result.ok && entry.action.kind === 'shop') {
            onShopOpened?.()
            openPlayerUi('negozio', { playerId, shopInteractionId: entry.id })
          }
        }}>
          {done ? 'Completata' : scent ? 'Usa Profumo speciale' : entry.action.kind === 'shop' ? 'Apri Arkastore' : entry.action.kind === 'heal' ? 'Cura la squadra' : encounter ? 'Avvia incontro' : entry.action.kind === 'travel' ? 'Parti' : entry.action.kind === 'check' ? 'Tenta la prova' : 'Interagisci'}
        </GameButton></div>
      </article>
    })}
    <p role="status" aria-live="polite">{message}</p>
  </div>
}
