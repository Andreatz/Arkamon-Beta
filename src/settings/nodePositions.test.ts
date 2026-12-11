import { describe, expect, it } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { applyNodePositions, countMovedNodes, exportNodePositions, normalizeNodePositions } from './nodePositions'

const venezia = getLocalMap('Venezia')!
const [first, second] = venezia.nodes

describe('pallini spostati dalla regia (11 dicembre 2026)', () => {
  it('sposta solo i pallini indicati e raddrizza le loro strade, lasciando le altre curve', () => {
    const moved = applyNodePositions(venezia, { [first.id]: { x: 12.5, y: 40 } })
    expect(moved.nodes.find((node) => node.id === first.id)).toMatchObject({ x: 12.5, y: 40, label: first.label })
    expect(moved.nodes.find((node) => node.id === second.id)).toEqual(second)
    for (const road of moved.roads) {
      const original = venezia.roads.find((candidate) => candidate.from === road.from && candidate.to === road.to)!
      if (road.from === first.id || road.to === first.id) expect(road.points).toEqual([])
      else expect(road).toBe(original)
    }
  })

  it('una posizione uguale a quella del gioco non cambia nulla (dopo l’incorporazione)', () => {
    expect(applyNodePositions(venezia, { [first.id]: { x: first.x, y: first.y } })).toBe(venezia)
    expect(applyNodePositions(venezia, undefined)).toBe(venezia)
  })

  it('esporta solo i pallini davvero spostati, con il numero del punto', () => {
    const positions = normalizeNodePositions({ Venezia: { [first.id]: { x: 12.5, y: 40 }, [second.id]: { x: second.x, y: second.y } }, Ignota: { n1: { x: 1, y: 1 } } })
    const file = exportNodePositions(positions, getLocalMap)
    expect(file).toMatchObject({ format: 'arkamon-node-positions', version: 1, maps: { Venezia: { [first.id]: { x: 12.5, y: 40, label: first.label } } } })
    expect(Object.keys(file.maps)).toEqual(['Venezia'])
    expect(countMovedNodes(positions, getLocalMap)).toBe(1)
    expect(countMovedNodes(positions, getLocalMap, 'Milano')).toBe(0)
  })

  it('scarta valori non validi e arrotonda a tre decimali dentro la pittura', () => {
    expect(normalizeNodePositions({ Venezia: { a: { x: 120.12345, y: -3 }, b: { x: 'no', y: 1 }, c: null }, d: 5 }))
      .toEqual({ Venezia: { a: { x: 100, y: 0 } } })
  })
})
