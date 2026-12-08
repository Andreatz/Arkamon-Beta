import { assetUrl } from '@/utils/assetUrl'
import { getLocalMap } from '@/data/localMaps'

/**
 * Sale dei Superquattro (8 dicembre 2026, richiesta dell'utente «la Lega dovrebbe avere le mappe»): la pittura `Lega-2` con le
 * otto sale, a sinistra quelle del giocatore 1 (pallini 1–4, dal basso), a destra quelle del giocatore 2 (5–8). Il Campione, se
 * c'è, sta nella sala in cima. Ogni sala mostra se l'incontro è vinto, in corso o ancora da affrontare.
 */
const CHAMPION_ROOM = { x: 50, y: 9 }

export function LeagueRoomsMap({ playerId, stages, completed, current }: {
  playerId: 1 | 2
  /** Nomi degli avversari nell'ordine degli incontri (4 o 5 con il Campione). */
  stages: readonly string[]
  completed: readonly number[]
  current: number | null
}) {
  const map = getLocalMap('Lega_2')
  if (!map) return null
  const rooms = stages.map((name, index) => {
    const node = index < 4 ? map.nodes.find((entry) => entry.id === `n${(playerId === 1 ? 1 : 5) + index}`) : undefined
    const point = node ? { x: node.x, y: node.y } : CHAMPION_ROOM
    const state = completed.includes(index) ? 'done' : current === index ? 'current' : 'next'
    return { name, index, point, state }
  })
  return <figure className="league-rooms" data-league-rooms={playerId} aria-label={`Sale della Lega del giocatore ${playerId}`}>
    <img src={assetUrl(map.image)} alt="" draggable={false} />
    {rooms.map((room) => <span key={room.index} className="league-room" data-state={room.state}
      style={{ left: `${room.point.x}%`, top: `${room.point.y}%` }} title={room.name}>
      <b aria-hidden="true">{room.state === 'done' ? '✓' : room.index + 1}</b>
      <span className="sr-only">{room.name}: {room.state === 'done' ? 'sconfitto' : room.state === 'current' ? 'prossimo incontro' : 'da affrontare'}</span>
    </span>)}
  </figure>
}
