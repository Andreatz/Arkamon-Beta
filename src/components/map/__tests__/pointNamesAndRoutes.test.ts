import { describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { builtInExits, LOCAL_MAP_ACCESS } from '@/data/localMapExits'
import { getLocalShortestRoute, getLocalRoutePath, routeEffort, getAdjacentLocalMapNodes } from '@/engine/localMapMovement'
import { compassDirection, exitDirection, pointName, pointNames } from '../pointNames'
import { consumedPoints } from '../consumedPoints'
import { newInteractionDefinition, type InteractionDefinition } from '@/interactions/types'
import { mapPointOverrides, normalizePointNames } from '@/interactions/pointNameStore'
vi.hoisted(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }))

const percorso1 = getLocalMap('Percorso_1')!
const percorso2 = getLocalMap('Percorso_2')!

describe('nomi visibili dei pallini', () => {
  it('nessun pallino mostra il numero «Punto N»', () => {
    const names = pointNames({ map: percorso1 })
    expect(Object.values(names).some((name) => /Punto \d/.test(name))).toBe(false)
    expect(names[percorso1.startNode]).toBe('Ingresso')
    expect(pointName({ map: getLocalMap('Venezia')! }, 'n3')).toBe('Strada')
  })

  it('precedenza: nome della regia, interazione, uscita, luoghi speciali, tipo', () => {
    const node = percorso2.nodes.find((entry) => entry.label === 'Punto 35')!.id
    const exits = builtInExits(percorso2)
    expect(exits[node]).toBe('Milano')
    expect(pointName({ map: percorso2, exits }, node)).toBe('Uscita verso Milano')
    expect(pointName({ map: percorso2, exits, interactionTitles: { [node]: 'Cancello' } }, node)).toBe('Cancello')
    expect(pointName({ map: percorso2, exits, interactionTitles: { [node]: 'Cancello' }, overrides: { [node]: 'Ponte di pietra' } }, node)).toBe('Ponte di pietra')
    expect(pointName({ map: percorso2, kinds: { n1: 'grass' } }, 'n1')).toBe('Erba alta')
    expect(pointName({ map: percorso2, special: { n1: 'Casa di Melia' }, kinds: { n1: 'grass' } }, 'n1')).toBe('Casa di Melia')
  })

  it('entrate e uscite del documento esistono tutte nelle reti, sul bordo o all’ingresso', () => {
    for (const [mapId, accesses] of Object.entries(LOCAL_MAP_ACCESS)) {
      const map = getLocalMap(mapId)!
      const numbers = new Set(map.nodes.map((node) => node.label))
      for (const access of accesses) for (const point of access.points) expect(numbers.has(`Punto ${point}`), `${mapId} ${point}`).toBe(true)
      const entry = accesses.find((access) => access.entry)
      if (entry) expect(map.nodes.find((node) => node.id === map.startNode)?.label, mapId).toBe(`Punto ${entry.points[0]}`)
    }
  })

  it('direzioni in otto spicchi e lato delle uscite', () => {
    expect(compassDirection({ x: 50, y: 50 }, { x: 60, y: 50 }).word).toBe('a est')
    expect(compassDirection({ x: 50, y: 50 }, { x: 50, y: 30 }).word).toBe('a nord')
    expect(compassDirection({ x: 50, y: 50 }, { x: 40, y: 60 }).word).toBe('a sud-ovest')
    expect(exitDirection({ x: 1, y: 40 }).word).toBe('a ovest')
    expect(exitDirection({ x: 60, y: 97 }).word).toBe('a sud')
  })

  it('la regia può rinominare, aggiungere o togliere un’uscita', () => {
    const saved = normalizePointNames({ names: { 'Percorso_2:n1': '  Ponte  ', bad: 'x' }, exits: { 'Percorso_2:n7': '', 'Percorso_2:n1': 'Torino', 'Percorso_2:n2': 'Atlantide' } })
    expect(saved.names).toEqual({ 'Percorso_2:n1': 'Ponte' })
    expect(saved.exits).toEqual({ 'Percorso_2:n7': '', 'Percorso_2:n1': 'Torino' })
    const merged = mapPointOverrides(saved, 'Percorso_2', builtInExits(percorso2))
    expect(merged.names).toEqual({ n1: 'Ponte' })
    expect(merged.exits.n7).toBeUndefined()
    expect(merged.exits.n1).toBe('Torino')
  })
})

describe('anteprima della strada', () => {
  it('trova il percorso più breve sulle strade e lo disegna', () => {
    const route = getLocalShortestRoute(percorso1, percorso1.startNode, 'n1')
    expect(route[0]).toBe(percorso1.startNode)
    expect(route[route.length - 1]).toBe('n1')
    for (let index = 1; index < route.length; index += 1) expect(getAdjacentLocalMapNodes(percorso1, route[index - 1])).toContain(route[index])
    expect(getLocalRoutePath(percorso1, route).length).toBeGreaterThanOrEqual(route.length)
    expect(getLocalShortestRoute(percorso1, 'n1', 'inesistente')).toEqual([])
  })

  it('conta movimenti e turni con le azioni rimaste', () => {
    expect(routeEffort(2, 1, 2)).toEqual({ moves: 2, turns: 1 })
    expect(routeEffort(3, 1, 2)).toEqual({ moves: 3, turns: 2 })
    expect(routeEffort(3, 1, 0)).toEqual({ moves: 3, turns: 2 })
    expect(routeEffort(5, 2, 1)).toEqual({ moves: 3, turns: 2 })
  })
})

describe('pallini già usati', () => {
  const definition = (patch: Partial<InteractionDefinition>): InteractionDefinition => ({ ...newInteractionDefinition('Percorso_1', 'n5', `id-${Math.random()}`), ...patch } as InteractionDefinition)
  const player = { cespugliVisitati: new Set(['Percorso_1:A']), allenatoriSconfitti: new Set([7]) }
  const progress = { completed1: ['dialogo'], completed2: [], completedShared: [] } as never

  it('segna cespugli esplorati, allenatori sconfitti e interazioni concluse', () => {
    const result = consumedPoints([
      definition({ nodeId: 'n5', action: { kind: 'bush', bush: 'A' } }),
      definition({ nodeId: 'n6', action: { kind: 'trainer', trainerId: 7 } }),
      definition({ id: 'dialogo', nodeId: 'n7' }),
      definition({ nodeId: 'n8', action: { kind: 'bush', bush: 'B' } }),
    ], 'Percorso_1', player, progress, 1)
    expect(result).toEqual({ n5: 'explored', n6: 'defeated', n7: 'done' })
  })

  it('un negozio o un’interazione ripetibile tengono aperto il pallino; gli eventi all’arrivo non contano', () => {
    const result = consumedPoints([
      definition({ nodeId: 'n5', action: { kind: 'bush', bush: 'A' } }),
      definition({ nodeId: 'n5', action: { kind: 'shop' }, repeatable: true }),
      definition({ nodeId: 'n6', action: { kind: 'trainer', trainerId: 7 } }),
      definition({ nodeId: 'n6', trigger: 'arrival' }),
    ], 'Percorso_1', player, progress, 1)
    expect(result).toEqual({ n6: 'defeated' })
  })
})
