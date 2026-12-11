import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getLocalMap, LOCAL_MAPS, type LocalMapNode } from '../localMaps'
import { canMoveOnLocalMap, getAdjacentLocalMapNodes, getLocalMapNode, getLocalRoadPath } from '@engine/localMapMovement'
import { LocalMapBoard } from '@components/map/LocalMapBoard'
import referenceData from './fixtures/routeTorinoReferences.json'

interface CityReference {
  city: string
  startNode: string
  nodes: Array<LocalMapNode & { label: string }>
  edges: string[][]
  numbers: number[]
  addedNumbers: number[]
  removedEdges: string[][]
  paths: number[][]
  sharedJunctions: SharedJunction[]
  authorizedNonMagentaEdges: number[][]
}

interface SharedJunction {
  terminalNumbers: number[]
  edges: number[][]
  pointPercent: { x: number; y: number }
}

const references: CityReference[] = referenceData
const counts: Record<string, [number, number]> = {
  Percorso_1: [50, 63], Percorso_2: [43, 58], Percorso_4: [47, 52],
  // 1° dicembre 2026: le pitture tornano ai loro percorsi (Percorso 13, Percorso 14 e Parte 1 del Percorso 15).
  Percorso_13: [36, 48], Percorso_14: [48, 59], Percorso_15: [36, 40], Torino: [51, 61],
}
const edgeKey = (from: string, to: string) => [from, to].sort().join(':')
// 11 dicembre 2026: i pallini stanno sulle strade delle pitture 8K, non più alle coordinate delle foto di riferimento;
// si confrontano ID, numeri e collegamenti (la coerenza delle posizioni è in `localMaps.test.ts`).
const normalizedNodes = (nodes: LocalMapNode[]) => nodes.map(({ id, label, drawMarker }) =>
  ({ id, label, drawMarker: Boolean(drawMarker) })).sort((a, b) => a.id.localeCompare(b.id))

describe.each(references)('$city - riferimento della foto e coordinate dei salvataggi', (reference) => {
  const map = getLocalMap(reference.city)!

  it('conserva ingresso e ID assegnando tutte le etichette della foto', () => {
    expect(map.startNode).toBe(reference.startNode)
    expect(map.nodes).toHaveLength(counts[reference.city][0])
    expect(normalizedNodes(map.nodes)).toEqual(normalizedNodes(reference.nodes))
    const numbers = map.nodes.map((node) => Number(node.label?.replace('Punto ', ''))).sort((a, b) => a - b)
    expect(numbers).toEqual(reference.numbers)
    expect(new Set(numbers).size).toBe(map.nodes.length)
  })

  it('include esattamente tutti i collegamenti della foto, senza scorciatoie o strade mancanti', () => {
    expect(map.roads).toHaveLength(counts[reference.city][1])
    const actual = map.roads.map((road) => edgeKey(road.from, road.to)).sort()
    expect(actual).toEqual(reference.edges.map(([from, to]) => edgeKey(from, to)).sort())
    expect(new Set(actual).size).toBe(map.roads.length)
  })

  it('offre a ogni pallino soltanto le uscite della foto, anche ai raccordi senza pallino', () => {
    for (const node of reference.nodes) {
      const expected = reference.edges.flatMap(([from, to]) =>
        from === node.id ? [to] : to === node.id ? [from] : []).sort()
      expect(getAdjacentLocalMapNodes(map, node.id).sort(), node.label).toEqual(expected)
    }
  })

  it('percorre tutte le strade in entrambi i sensi mantenendo le medesime curve', () => {
    for (const [from, to] of reference.edges) {
      expect(canMoveOnLocalMap(map, from, to), `${from} → ${to}`).toBe(true)
      expect(canMoveOnLocalMap(map, to, from), `${to} → ${from}`).toBe(true)
      const forward = getLocalRoadPath(map, from, to)
      expect(forward.length).toBeGreaterThanOrEqual(2)
      expect(forward[0]).toEqual({ x: getLocalMapNode(map, from).x, y: getLocalMapNode(map, from).y })
      expect(forward[forward.length - 1]).toEqual({ x: getLocalMapNode(map, to).x, y: getLocalMapNode(map, to).y })
      expect(getLocalRoadPath(map, to, from)).toEqual([...forward].reverse())
    }
  })

  it('rende tutti i pallini raggiungibili dall’ingresso mantenuto', () => {
    const visited = new Set([reference.startNode])
    const pending = [reference.startNode]
    while (pending.length) {
      for (const destination of getAdjacentLocalMapNodes(map, pending.shift()!)) {
        if (!visited.has(destination)) {
          visited.add(destination)
          pending.push(destination)
        }
      }
    }
    expect([...visited].sort()).toEqual(reference.nodes.map((node) => node.id).sort())
  })

  it.each(reference.removedEdges)('rifiuta la vecchia scorciatoia %s–%s in entrambi i sensi', (from, to) => {
    expect(canMoveOnLocalMap(map, from, to)).toBe(false)
    expect(canMoveOnLocalMap(map, to, from)).toBe(false)
    expect(getLocalRoadPath(map, from, to)).toEqual([])
    expect(getLocalRoadPath(map, to, from)).toEqual([])
  })

  it('usa le etichette della foto nei controlli e lascia i pallini senza numeri visibili', () => {
    const markup = renderToStaticMarkup(createElement(LocalMapBoard, {
      map,
      players: [{ id: 1, name: 'Alice', nodeId: map.startNode }, { id: 2, name: 'Bruno', nodeId: map.startNode }],
      activePlayerId: 1, remainingActions: 2, canMove: true,
      onMove: () => true, onSelectNode: () => undefined,
    }))
    const buttons = [...markup.matchAll(/<button\b([^>]*data-local-map-node="([^"]+)"[^>]*)>([\s\S]*?)<\/button>/g)]
    expect(buttons).toHaveLength(reference.nodes.length)
    for (const [, attributes, id, body] of buttons) {
      const expected = reference.nodes.find((node) => node.id === id)!
      expect(attributes, id).toContain(`aria-label="${expected.label},`)
      expect(body.replace(/<[^>]*>/g, '').trim(), id).toBe('')
      // 10 dicembre 2026: le pitture 8K non hanno pallini dipinti, il gioco li disegna tutti.
      expect(body.includes('class="local-map-node-marker"'), id).toBe(true)
    }
  })
})

describe('raccordi senza pallino dei nuovi percorsi e di Torino', () => {
  for (const reference of references) {
    for (const junction of reference.sharedJunctions) {
      it(`${reference.city}: collega ${junction.terminalNumbers.join('/')} attraverso lo stesso raccordo senza fermate`, () => {
        const map = getLocalMap(reference.city)!
        const idOf = (number: number) => reference.nodes.find((node) => node.label === `Punto ${number}`)!.id
        expect(map.nodes).toHaveLength(counts[reference.city][0])
        for (const [from, to] of junction.edges) {
          // 11 dicembre 2026: le strade seguono quelle dipinte nell'8K; il raccordo resta senza fermata.
          const forward = getLocalRoadPath(map, idOf(from), idOf(to))
          expect(canMoveOnLocalMap(map, idOf(from), idOf(to))).toBe(true)
          expect(getLocalRoadPath(map, idOf(to), idOf(from))).toEqual([...forward].reverse())
        }
      })
    }
  }
})

describe('precisazioni Torino e Percorso 15', () => {
  const torino = references.find((reference) => reference.city === 'Torino')!
  const idOf = (number: number) => torino.nodes.find((node) => node.label === `Punto ${number}`)!.id

  it('Torino disegna soltanto i nuovi pallini 13 e 47 e impedisce di saltarli', () => {
    const map = getLocalMap('Torino')!
    expect(getLocalMapNode(map, 'n50')).toMatchObject({ label: 'Punto 13', drawMarker: true })
    expect(getLocalMapNode(map, 'n51')).toMatchObject({ label: 'Punto 47', drawMarker: true })
    expect(map.nodes.filter((node) => node.drawMarker).map((node) => node.id).sort()).toEqual(['n50', 'n51'])
    expect(getAdjacentLocalMapNodes(map, 'n50').sort()).toEqual([12, 14].map(idOf).sort())
    expect(getAdjacentLocalMapNodes(map, 'n51').sort()).toEqual([45, 48].map(idOf).sort())
    for (const [from, to] of [[12, 14], [45, 48]]) {
      expect(canMoveOnLocalMap(map, idOf(from), idOf(to))).toBe(false)
      expect(canMoveOnLocalMap(map, idOf(to), idOf(from))).toBe(false)
    }
  })

  it('conserva il collegamento 35–36 della seconda mappa di Via Vittoria (ex Percorso 15) confermato dall’utente e la sua curva precedente', () => {
    const reference = references.find((candidate) => candidate.city === 'Percorso_15')!
    expect(reference.authorizedNonMagentaEdges).toEqual([[35, 36]])
    const map = getLocalMap('Percorso_15')!
    const forward = getLocalRoadPath(map, 'n31', 'n34')
    // 11 dicembre 2026: la curva segue la strada dipinta nell'8K.
    expect(forward.length).toBeGreaterThanOrEqual(2)
    expect(canMoveOnLocalMap(map, 'n31', 'n34')).toBe(true)
    expect(getLocalRoadPath(map, 'n34', 'n31')).toEqual([...forward].reverse())
  })

  it('completa le sedici mappe con 771 punti, 922 collegamenti e soltanto sei pallini aggiunti', () => {
    // Le dieci reti del 23 novembre 2026 hanno il proprio conteggio in fondo.
    const added = new Set(['Civitavecchia', 'Grosseto', 'Leggendario_Percorso_3', 'Leggendario_Percorso_11', 'Leggendario_Percorso_12',
      'Nascondiglio_Team_Towers', 'Percorso_5', 'Percorso_6', 'Percorso_7', 'Percorso_8'])
    const fresh = Object.values(LOCAL_MAPS).filter((map) => added.has(map.id))
    expect(fresh).toHaveLength(10)
    expect(fresh.reduce((total, map) => total + map.nodes.length, 0)).toBe(583)
    expect(fresh.reduce((total, map) => total + map.roads.length, 0)).toBe(691)
    expect(fresh.some((map) => map.nodes.some((node) => node.drawMarker))).toBe(false)
    const latest = new Set(['Percorso_9', 'Percorso_10', 'Percorso_12', 'Pescara', 'Via_Vittoria_3'])
    const newest = Object.values(LOCAL_MAPS).filter((map) => latest.has(map.id))
    expect(newest.reduce((total, map) => total + map.nodes.length, 0)).toBe(476)
    expect(newest.reduce((total, map) => total + map.roads.length, 0)).toBe(605)
    expect(newest.flatMap((map) => map.nodes.filter((node) => node.drawMarker).map((node) => `${map.id}/${node.id}`))).toEqual(['Pescara/n54'])
    // Reti del 28 novembre 2026: 42 punti e 43 collegamenti, tre pallini disegnati dal gioco; dal 4 dicembre 2026
    // la pittura di Pordenone è pulita e il gioco disegna anche i suoi dodici pallini. Il 9 dicembre 2026 le Sale della Lega
    // ricevono la sala del Campione (n10, disegnato dal gioco): 43 punti e 44 collegamenti.
    const lastMaps = new Set(['Percorso_3', 'Percorso_11', 'Pordenone', 'Lega_2'])
    const last = Object.values(LOCAL_MAPS).filter((map) => lastMaps.has(map.id))
    expect(last.reduce((total, map) => total + map.nodes.length, 0)).toBe(43)
    expect(last.reduce((total, map) => total + map.roads.length, 0)).toBe(44)
    expect(last.flatMap((map) => map.nodes.filter((node) => node.drawMarker).map((node) => `${map.id}/${node.id}`)).sort())
      .toEqual(['Lega_2/n10', 'Lega_2/n9', 'Percorso_11/n9', 'Percorso_3/n12', ...Array.from({ length: 12 }, (_, index) => `Pordenone/n${index + 1}`)].sort())
    // 8 dicembre 2026: l'arena della Lega di Roma non fa parte di queste reti.
    const maps = Object.values(LOCAL_MAPS).filter((map) => !added.has(map.id) && !latest.has(map.id) && !lastMaps.has(map.id) && map.id !== 'Lega_Roma')
    expect(maps).toHaveLength(16)
    expect(maps.reduce((total, map) => total + map.nodes.length, 0)).toBe(771)
    expect(maps.reduce((total, map) => total + map.roads.length, 0)).toBe(922)
    expect(maps.flatMap((map) => map.nodes.filter((node) => node.drawMarker)
      .map((node) => `${map.id}/${node.id}`)).sort()).toEqual([
      'Cagliari/n41', 'Milano/n56', 'ReggioCalabria/n45', 'ReggioCalabria/n46', 'Torino/n50', 'Torino/n51',
    ])
  })
})
