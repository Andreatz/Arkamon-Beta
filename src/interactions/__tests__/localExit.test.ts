import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { builtInExits } from '@/data/localMapExits'
import { useGameStore } from '@/store/gameStore'
import { BUILT_IN_INTERACTIONS, BUILT_IN_ROAD_BLOCKS } from '../builtInCatalog'
import { exitArrivalNode, resolveLocalExit, type ExitsOf } from '../localExit'
import type { InteractionDefinition } from '../types'
import { newInteractionDefinition } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

const exitsOf: ExitsOf = (map) => builtInExits(map)
const nodeOf = (mapId: string, point: number) => getLocalMap(mapId)!.nodes.find((node) => node.label === `Punto ${point}`)!.id
const store = () => useGameStore.getState()

function standOn(mapId: string, point: number, actions = 2) {
  useGameStore.setState({
    posizione1: { mappaId: 'mappa-principale', luogo: mapId, x: 0, y: 0, direzione: 'S' },
    posizioniLocali1: { [mapId]: nodeOf(mapId, point) },
    giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: actions },
  })
}

describe('uscite delle mappe locali (4 dicembre 2026)', () => {
  beforeEach(() => store().reset())

  it('da Napoli porta al Percorso 12, sul pallino che riporta a Napoli, con un movimento', () => {
    standOn('Napoli', 10)
    const result = resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS)
    expect(result.ok).toBe(true)
    expect(result.destination).toBe('Percorso_12')
    expect(result.patch?.posizione1?.luogo).toBe('Percorso_12')
    expect(result.patch?.posizioniLocali1?.Percorso_12).toBe(nodeOf('Percorso_12', 12))
    expect(result.patch?.turnoOverworld?.azioniRimaste).toBe(1)
  })

  it('senza un’uscita di ritorno si entra dall’ingresso della mappa', () => {
    standOn('Venezia', 20)
    const result = resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS)
    expect(result.patch?.posizioniLocali1?.Percorso_1).toBe(getLocalMap('Percorso_1')!.startNode)
  })

  it('rispetta le strade bloccate e i movimenti rimasti', () => {
    standOn('Civitavecchia', 37)
    const closed = resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS)
    expect(closed.ok).toBe(false)
    expect(closed.message).toContain('Strada chiusa per lavori')
    // Dalla Parte 2 del Percorso 15 vale la linea rossa fra Percorso 15 e Grosseto.
    standOn('Via_Vittoria_3', 1)
    expect(resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS).ok).toBe(false)
    expect(resolveLocalExit(store(), 1, exitsOf, [], BUILT_IN_INTERACTIONS).patch?.posizione1?.luogo).toBe('Grosseto')
    standOn('Napoli', 10, 0)
    expect(resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS).ok).toBe(false)
    standOn('Napoli', 3)
    expect(resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS).message).toContain('non porta fuori')
  })

  it('fa partire gli eventi all’arrivo del pallino d’ingresso', () => {
    standOn('Napoli', 10)
    const event: InteractionDefinition = { ...newInteractionDefinition('Percorso_12', nodeOf('Percorso_12', 12), 'arrivo-percorso-12'),
      title: 'Benvenuto', dialogue: 'Un cartello ti dà il benvenuto.', trigger: 'arrival' }
    const result = resolveLocalExit(store(), 1, exitsOf, [], [event])
    expect(result.notices?.map((notice) => notice.title)).toEqual(['Benvenuto'])
  })

  it('evita un pallino d’arrivo chiuso', () => {
    const map = getLocalMap('Percorso_12')!
    const back = nodeOf('Percorso_12', 12)
    expect(exitArrivalNode(map, builtInExits(map), ['Napoli'])).toBe(back)
    expect(exitArrivalNode(map, builtInExits(map), ['Napoli'], new Set([back]))).toBe(map.startNode)
  })
})
