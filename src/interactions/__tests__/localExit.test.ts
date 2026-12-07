import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { builtInExits, localMapArrival } from '@/data/localMapExits'
import { useGameStore } from '@/store/gameStore'
import { BUILT_IN_INTERACTIONS, BUILT_IN_ROAD_BLOCKS } from '../builtInCatalog'
import { entryNodeFor, resolveLocalExit, type ExitsOf } from '../localExit'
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

  it('passa direttamente dal Percorso 4 al 6 finché nessun giocatore batte Asso', () => {
    standOn('Percorso_4', 39)
    expect(store().muoviAvatarMappaPrincipale(1, 'Percorso_5')).toBe(false)
    expect(resolveLocalExit(store(), 1, exitsOf, [], []).destination).toBe('Percorso_6')
    expect(store().muoviAvatarMappaPrincipale(1, 'Percorso_6')).toBe(true)
    standOn('Percorso_6', 1)
    expect(resolveLocalExit(store(), 1, exitsOf, [], []).destination).toBe('Percorso_4')
    standOn('Grosseto', 1)
    expect(resolveLocalExit(store(), 1, exitsOf, [], []).message).toContain('Asso')
    useGameStore.setState((state) => ({ giocatore2: { ...state.giocatore2, allenatoriSconfitti: new Set([233]) } }))
    expect(resolveLocalExit(store(), 1, exitsOf, [], []).destination).toBe('Percorso_5')
    expect(store().muoviAvatarMappaPrincipale(1, 'Percorso_5')).toBe(true)
  })

  it('da Venezia si entra nel Percorso 1 dall’ingresso del documento (1/50), non dall’uscita verso Piacenza', () => {
    standOn('Venezia', 20)
    const result = resolveLocalExit(store(), 1, exitsOf, BUILT_IN_ROAD_BLOCKS, BUILT_IN_INTERACTIONS)
    expect(result.patch?.posizioniLocali1?.Percorso_1).toBe(nodeOf('Percorso_1', 1))
    expect(getLocalMap('Percorso_1')!.startNode).toBe(nodeOf('Percorso_1', 1))
  })

  it('il giocatore 2 usa il secondo pallino delle coppie d’accesso', () => {
    const map = getLocalMap('Percorso_1')!
    expect(localMapArrival(map, ['Venezia'], 2)).toBe(nodeOf('Percorso_1', 50))
    expect(localMapArrival(map, ['Piacenza'], 1)).toBe(nodeOf('Percorso_1', 37))
    expect(localMapArrival(map, ['Piacenza'], 2)).toBe(nodeOf('Percorso_1', 46))
    // Senza un accesso verso la provenienza si entra dall’ingresso.
    expect(localMapArrival(map, ['Roma'], 2)).toBe(nodeOf('Percorso_1', 50))
    // Dalla Parte 2 del Percorso 15 si arriva sulla linea rossa (15).
    expect(localMapArrival(map, ['Via_Vittoria_3'], 1)).toBe(nodeOf('Percorso_1', 15))
  })

  it('le entrate sono anche uscite verso il luogo di provenienza, tranne Pordenone', () => {
    expect(builtInExits(getLocalMap('Percorso_1')!)[nodeOf('Percorso_1', 1)]).toBe('Venezia')
    expect(builtInExits(getLocalMap('Venezia')!)[nodeOf('Venezia', 1)]).toBeUndefined()
    expect(builtInExits(getLocalMap('Foggia')!)[nodeOf('Foggia', 53)]).toBe('Percorso_10')
  })

  it('dalla mappa principale si apre la mappa locale sull’accesso del luogo di provenienza', () => {
    useGameStore.setState({
      posizione1: { mappaId: 'mappa-principale', luogo: 'Percorso_1', x: 0, y: 0, direzione: 'S' },
      posizioniLocali1: { Piacenza: nodeOf('Piacenza', 30) },
      giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
    })
    expect(store().muoviAvatarMappaPrincipale(1, 'Piacenza')).toBe(true)
    expect(store().posizione1.provenienza).toBe('Percorso_1')
    expect(store().apriMappaLocale(1, 'Piacenza', entryNodeFor(store(), 1, 'Piacenza', BUILT_IN_ROAD_BLOCKS))).toBe(true)
    expect(store().posizioniLocali1.Piacenza).toBe(nodeOf('Piacenza', 1))
    expect(store().posizione1.provenienza).toBeUndefined()
    // Riaprendo la mappa senza viaggiare resta la posizione raggiunta.
    useGameStore.setState({ posizioniLocali1: { Piacenza: nodeOf('Piacenza', 30) } })
    expect(store().apriMappaLocale(1, 'Piacenza', entryNodeFor(store(), 1, 'Piacenza', BUILT_IN_ROAD_BLOCKS))).toBe(true)
    expect(store().posizioniLocali1.Piacenza).toBe(nodeOf('Piacenza', 30))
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

  it('la telefonata del Percorso 10 parte anche per chi entra dal secondo ingresso (12)', async () => {
    useGameStore.setState({
      posizione1: { mappaId: 'mappa-principale', luogo: 'Percorso_10', x: 0, y: 0, direzione: 'S' },
      posizione2: { mappaId: 'mappa-principale', luogo: 'ReggioCalabria', x: 0, y: 0, direzione: 'S' },
      posizioniLocali1: { Percorso_10: nodeOf('Percorso_10', 1) }, posizioniLocali2: {},
      giocatoreAttivo: 2, turnoOverworld: { giocatoreAttivo: 2, azioniRimaste: 2 },
    })
    expect(store().muoviAvatarMappaPrincipale(2, 'Percorso_10')).toBe(true)
    const entry = entryNodeFor(store(), 2, 'Percorso_10', BUILT_IN_ROAD_BLOCKS)
    expect(entry?.[0]).toBe(nodeOf('Percorso_10', 12))
    const call = { ...newInteractionDefinition('Percorso_10', nodeOf('Percorso_10', 1), 'telefonata'),
      title: 'Telefonata', dialogue: 'Squillano i telefoni.', trigger: 'arrival' as const, arrivalNeedsBothPlayers: true, scope: 'shared' as const }
    const { useInteractionStore } = await import('../interactionStore')
    useInteractionStore.setState({ interactions: [call] })
    expect(store().apriMappaLocale(2, 'Percorso_10', entry)).toBe(true)
    expect(store().avvisoInterazione?.map((notice) => notice.title)).toContain('Telefonata')
  })

  it('evita un pallino d’arrivo chiuso', () => {
    const map = getLocalMap('Percorso_12')!
    const back = nodeOf('Percorso_12', 12)
    expect(localMapArrival(map, ['Napoli'], 1)).toBe(back)
    expect(localMapArrival(map, ['Napoli'], 1, new Set([back]))).toBe(nodeOf('Percorso_12', 39))
  })
})
