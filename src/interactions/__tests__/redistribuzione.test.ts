import { describe, expect, it } from 'vitest'
import { getAllenatore } from '@/data'
import { getLocalMap } from '@/data/localMaps'
import { LOCAL_MAP_ACCESS } from '@/data/localMapExits'
import { DOCUMENT_CONTENT } from '../documentCatalog'

// 8 dicembre 2026 (richiesta dell'utente): vicino agli ingressi i cespugli, poi gli allenatori dal più debole al più forte
// man mano che ci si avvicina alle uscite (generatore: scripts/data/interazioni-documento/redistribute.py).
const ROUTES = ['Percorso_1', 'Percorso_2', 'Percorso_4', 'Percorso_5', 'Percorso_6', 'Percorso_7', 'Percorso_9', 'Percorso_10', 'Percorso_12', 'Percorso_13', 'Percorso_14']

function distances(mapId: string): Map<string, number> {
  const map = getLocalMap(mapId)!
  const byNumber = new Map(map.nodes.map((node) => [Number(node.label?.replace('Punto ', '')), node.id]))
  const entry = (LOCAL_MAP_ACCESS[mapId] ?? []).filter((access) => access.entry).flatMap((access) => access.points.map((point) => byNumber.get(point)!))
  const result = new Map<string, number>((entry.length ? entry : [map.startNode]).map((id) => [id, 0]))
  const queue = [...result.keys()]
  while (queue.length) {
    const current = queue.shift()!
    for (const road of map.roads) {
      const other = road.from === current ? road.to : road.to === current ? road.from : undefined
      if (other && !result.has(other)) { result.set(other, result.get(current)! + 1); queue.push(other) }
    }
  }
  return result
}
const strength = (trainerId: number) => Math.max(...getAllenatore(trainerId)!.squadra.filter(Boolean).map((member) => member!.livello))

describe('cespugli e allenatori lungo i percorsi', () => {
  for (const mapId of ROUTES) it(mapId, () => {
    const distance = distances(mapId)
    const here = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === mapId && !entry.requirements.completedInteractions.length)
    const bushes = here.filter((entry) => entry.action.kind === 'bush').map((entry) => distance.get(entry.nodeId)!)
    const trainers = here.flatMap((entry) => entry.action.kind === 'trainer' && getAllenatore(entry.action.trainerId)?.tipo === 'NPC'
      ? [{ distance: distance.get(entry.nodeId)!, strength: strength(entry.action.trainerId) }] : [])
      .sort((a, b) => a.distance - b.distance)
    expect(Math.max(...bushes)).toBeLessThanOrEqual(Math.min(...trainers.map((trainer) => trainer.distance)))
    for (let index = 1; index < trainers.length; index += 1) {
      if (trainers[index].distance > trainers[index - 1].distance) expect(trainers[index].strength).toBeGreaterThanOrEqual(trainers[index - 1].strength)
    }
  })
})
