import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { exitLabelPlacement } from '@/components/map/pointNames'
import { getAdjacentMainMapNodes, isMainMapSeaRoute } from '@/data/mainMapRoads'
import { builtInExits, localMapArrival } from '@/data/localMapExits'
import { calcolaVariazioneMonete, calcolaHPMax } from '@/engine/battleEngine'
import { closedPlaceOf, mainRoadBlock } from '@/engine/roadBlocks'
import { condividiEsperienza, registraAttaccante, ultimiAttaccanti } from '@/engine/sharedExperience'
import { apriNegozio, chiudiNegozio } from '@/engine/turnoOverworld'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import type { PokemonIstanza } from '@/types'
import { DOCUMENT_CONTENT } from '../documentCatalog'
import { useInteractionStore } from '../interactionStore'
import { localExitDestination } from '../localExit'
import { roadBlockContextFor } from '../roadBlockRuntime'
import { interactionRequirementMessage, resolveConfiguredInteraction } from '../runtime'
import { emptyInteractionProgress, MAIN_MAP_BLOCK_ID, newInteractionDefinition, type InteractionDefinition } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

const map = getLocalMap('Venezia')!
const store = () => useGameStore.getState()
const docEntry = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!

function entry(id: string, patch: Partial<InteractionDefinition> = {}): InteractionDefinition {
  return { ...newInteractionDefinition(map.id, map.startNode, id), title: `Prova ${id}`, ...patch }
}

beforeEach(() => {
  store().reset()
  const state = store()
  useGameStore.setState({
    giocatore1: { ...state.giocatore1, nome: 'Maggi', monete: 600, squadra: [creaIstanza(1, 5)!] },
    giocatore2: { ...state.giocatore2, nome: 'Melia', monete: 100, squadra: [creaIstanza(5, 5)!] },
    posizione1: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' },
    posizione2: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' },
    posizioniLocali1: { [map.id]: map.startNode }, posizioniLocali2: { [map.id]: 'n1' },
    giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
    scenaCorrente: { scena: 'citta', payload: { luogo: map.id } },
    interactionProgress: emptyInteractionProgress(),
  })
  useInteractionStore.setState({ interactions: [], roadBlocks: [] })
})

describe('esperienza condivisa', () => {
  const pokemon = (id: string, livello: number, hp?: number): PokemonIstanza => {
    const istanza: PokemonIstanza = { ...creaIstanza(1, livello)!, istanzaId: id }
    return hp === undefined ? istanza : { ...istanza, hp }
  }
  it('dà l’EXP anche a chi è andato KO dopo aver attaccato: sale di livello e resta KO', () => {
    const squadra = [pokemon('a', 8), pokemon('c', 7, 0), pokemon('d', 7)]
    const result = condividiEsperienza(squadra, ['a', 'c'], 'a', creaIstanza(13, 5)!)
    expect(result.guadagni.map((gain) => gain.prima.istanzaId)).toEqual(['c'])
    const caduto = result.squadra.find((p) => p.istanzaId === 'c')!
    expect(caduto.livello).toBe(8)
    expect(caduto.hp).toBe(0)
    expect(result.squadra.find((p) => p.istanzaId === 'a')?.livello).toBe(8)
    expect(result.squadra.find((p) => p.istanzaId === 'd')?.livello).toBe(7)
  })
  it('vale solo per gli ultimi due Arkamon che hanno attaccato (sera del 7 dicembre)', () => {
    let attaccanti: string[] = []
    for (const id of ['a', 'b', 'c', 'b', 'd']) attaccanti = registraAttaccante(attaccanti, id)
    expect(attaccanti).toEqual(['a', 'c', 'b', 'd'])
    expect(ultimiAttaccanti(attaccanti)).toEqual(['d', 'b'])
    const squadra = [pokemon('a', 8), pokemon('b', 7), pokemon('c', 7), pokemon('d', 8)]
    const result = condividiEsperienza(squadra, ultimiAttaccanti(attaccanti), 'd', creaIstanza(13, 5)!)
    expect(result.guadagni.map((gain) => gain.prima.istanzaId)).toEqual(['b'])
    expect(result.squadra.map((p) => p.livello)).toEqual([8, 8, 7, 8])
  })
  it('rispetta la fascia di dieci livelli della squadra', () => {
    const squadra = [pokemon('a', 5), pokemon('b', 15)]
    const result = condividiEsperienza(squadra, ['b'], 'a', creaIstanza(13, 5)!)
    expect(result.guadagni).toEqual([])
    expect(result.squadra[1].livello).toBe(15)
  })
  it('chi raggiunge il livello d’evoluzione evolve subito', () => {
    const squadra = [pokemon('a', 15), pokemon('b', 14)]
    const result = condividiEsperienza(squadra, ['b'], 'a', creaIstanza(13, 5)!)
    expect(result.guadagni[0]).toMatchObject({ evoluta: true, livelliGuadagnati: 1 })
    expect(result.squadra[1].specieId).not.toBe(1)
    expect(result.squadra[1].hp).toBe(calcolaHPMax(result.squadra[1]))
  })
})

describe('monete degli allenatori dal Database', () => {
  it('usa guadagno e perdita scritti, altrimenti le regole di prima', () => {
    expect(calcolaVariazioneMonete('vittoria', 'NPC', { guadagno: 50, perdita: 25 })).toBe(50)
    expect(calcolaVariazioneMonete('sconfitta', 'NPC', { guadagno: 50, perdita: 25 })).toBe(-25)
    expect(calcolaVariazioneMonete('vittoria', 'NPC')).toBe(200)
    expect(calcolaVariazioneMonete('sconfitta', 'Capopalestra')).toBe(-200)
  })
})

describe('Arkastore: l’ingresso costa l’azione, dentro si compra gratis', () => {
  it('apre una volta, si riapre gratis e all’uscita passa il turno se non restano azioni', () => {
    const dentro = apriNegozio({ giocatoreAttivo: 1, azioniRimaste: 1 }, 1, 'Venezia:n56')
    expect(dentro).toMatchObject({ azioniRimaste: 0, negozioPagato: 'Venezia:n56' })
    expect(apriNegozio(dentro, 1, 'Venezia:n56')).toBe(dentro)
    expect(chiudiNegozio(dentro, 1)).toEqual({ giocatoreAttivo: 2, azioniRimaste: 2 })
    const conMovimento = apriNegozio({ giocatoreAttivo: 1, azioniRimaste: 2 }, 1, 'Venezia:n56')
    expect(chiudiNegozio(conMovimento, 1)).toMatchObject({ giocatoreAttivo: 1, azioniRimaste: 1 })
    expect(chiudiNegozio(conMovimento, 1).negozioPagato).toBeUndefined()
  })
})

describe('volantini: prova «Affare o Fuffa?» giocata fuori dal gioco', () => {
  const flyer = () => entry('volantino', { scope: 'shared', dialogue: 'Affare o Fuffa?',
    cost: { coins: 0, items: { volantino: 1 } }, reward: { coins: 0, items: { 'volantino-consegnato': 1 } },
    action: { kind: 'manual', successText: 'Ricevuta!', failureText: 'Niente da fare.' } })

  it('le voci del documento hanno solo la domanda e i due esiti', () => {
    const doc = docEntry('doc-milano-volantino-1')
    expect(doc).toMatchObject({ dialogue: 'Affare o Fuffa?', scope: 'shared', action: { kind: 'manual' } })
    expect(doc.outcome).toBeUndefined()
  })
  it('chiede l’esito; il successo consegna la ricevuta e chiude il pallino per entrambi', () => {
    useGameStore.setState((state) => ({ giocatore1: { ...state.giocatore1, inventario: { volantino: 2 } } }))
    const definition = flyer()
    expect(resolveConfiguredInteraction(store(), definition, 1).ok).toBe(false)
    const done = resolveConfiguredInteraction(store(), definition, 1, Math.random, { outcome: 'success' })
    expect(done).toMatchObject({ ok: true, message: 'Ricevuta!' })
    expect(done.patch?.giocatore1?.inventario).toMatchObject({ volantino: 1, 'volantino-consegnato': 1 })
    expect(done.patch?.interactionProgress?.completedShared).toContain(definition.id)
  })
  it('il fallimento restituisce il volantino senza ricevuta', () => {
    useGameStore.setState((state) => ({ giocatore1: { ...state.giocatore1, inventario: { volantino: 2 } } }))
    const failed = resolveConfiguredInteraction(store(), flyer(), 1, Math.random, { outcome: 'failure' })
    expect(failed).toMatchObject({ ok: true, message: 'Niente da fare.' })
    expect(failed.patch?.giocatore1?.inventario.volantino).toBe(2)
    expect(failed.patch?.giocatore1?.inventario['volantino-consegnato'] ?? 0).toBe(0)
  })
})

describe('biglietto del traghetto che vale per sempre', () => {
  const ferry = () => ({ ...docEntry('doc-civitavecchia-traghetto') })
  const atFerry = (monete: number, inventario: Record<string, number> = {}) => {
    const definition = ferry()
    const civitavecchia = getLocalMap('Civitavecchia')!
    useGameStore.setState((state) => ({
      giocatore1: { ...state.giocatore1, monete, inventario },
      posizione1: { ...state.posizione1, luogo: civitavecchia.id }, posizioniLocali1: { [civitavecchia.id]: definition.nodeId },
      scenaCorrente: { scena: 'citta', payload: { luogo: civitavecchia.id } },
    }))
    return definition
  }
  it('si paga la prima volta e si riceve il biglietto; poi si viaggia gratis', () => {
    const definition = atFerry(600)
    expect(definition.action).toMatchObject({ kind: 'travel', ticket: 'biglietto-traghetto' })
    const first = resolveConfiguredInteraction(store(), definition, 1)
    expect(first.ok).toBe(true)
    expect(first.patch?.giocatore1).toMatchObject({ monete: 100, inventario: { 'biglietto-traghetto': 1 } })
    atFerry(0, { 'biglietto-traghetto': 1 })
    expect(interactionRequirementMessage(store(), definition, 1)).toBeNull()
    const again = resolveConfiguredInteraction(store(), definition, 1)
    expect(again.ok).toBe(true)
    expect(again.patch?.giocatore1).toMatchObject({ monete: 0, inventario: { 'biglietto-traghetto': 1 } })
  })
  it('senza biglietto e senza monete non si parte', () => {
    const definition = atFerry(100)
    expect(resolveConfiguredInteraction(store(), definition, 1).ok).toBe(false)
  })
})

describe('contenuti del documento del 7 dicembre', () => {
  it('la Casa di Asso vale per entrambi e sblocca Eddy e Paz', () => {
    expect(docEntry('doc-torino-casa-asso').scope).toBe('shared')
    expect(docEntry('doc-torino-eddy').requirements.completedInteractions).toContain('doc-torino-casa-asso')
  })
  it('Eddy e Paz si sfidano quando l’altro giocatore è sullo stesso pallino', () => {
    const eddy = docEntry('doc-torino-eddy')
    const torino = getLocalMap('Torino')!
    const state = { ...store(), interactionProgress: { ...emptyInteractionProgress(), completedShared: ['doc-torino-casa-asso'] },
      posizione1: { ...store().posizione1, luogo: torino.id }, posizione2: { ...store().posizione2, luogo: torino.id },
      posizioniLocali1: { [torino.id]: eddy.nodeId }, posizioniLocali2: { [torino.id]: 'n1' } }
    expect(interactionRequirementMessage(state, eddy, 1)).toContain('altro giocatore')
    expect(interactionRequirementMessage({ ...state, posizioniLocali2: { [torino.id]: eddy.nodeId } }, eddy, 1)).toBeNull()
  })
})

describe('strade del 7 dicembre', () => {
  const blocks = DOCUMENT_CONTENT.roadBlocks
  const context = (patch: { gyms?: number[]; completed?: string[] } = {}) => roadBlockContextFor({
    giocatore1: { allenatoriSconfitti: new Set(patch.gyms ?? []) }, giocatore2: { allenatoriSconfitti: new Set() },
    interactionProgress: { ...emptyInteractionProgress(), completedShared: patch.completed ?? [] },
    league: { players: { 1: { status: 'idle' }, 2: { status: 'idle' } }, winner: null } as never,
  }, 1)

  it('il Percorso 5 è chiuso fino ad Asso; chi c’è già ne esce; dal Percorso 4 si va al 6', () => {
    const percorso5 = blocks.find((block) => block.id === 'doc-percorso-5-chiuso-fino-ad-asso')!
    expect(closedPlaceOf(percorso5)).toBe('Percorso_5')
    expect(mainRoadBlock(blocks, context(), 'Percorso_4', 'Percorso_5', MAIN_MAP_BLOCK_ID)?.id).toBe(percorso5.id)
    expect(mainRoadBlock(blocks, context(), 'Percorso_6', 'Percorso_5', MAIN_MAP_BLOCK_ID)?.id).toBe(percorso5.id)
    expect(mainRoadBlock(blocks, context(), 'Percorso_5', 'Percorso_6', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock(blocks, context({ gyms: [233] }), 'Percorso_4', 'Percorso_5', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(getAdjacentMainMapNodes('Percorso_4')).toContain('Percorso_6')
  })
  it('le uscite verso il Percorso 5 deviano finché è chiuso', () => {
    const state = { ...store(), interactionProgress: emptyInteractionProgress() }
    expect(localExitDestination(state, 1, 'Percorso_4', 'Percorso_5', blocks)).toBe('Percorso_6')
    expect(localExitDestination(state, 1, 'Percorso_6', 'Percorso_5', blocks)).toBe('Percorso_4')
    const won = { ...state, giocatore1: { ...state.giocatore1, allenatoriSconfitti: new Set([233]) } }
    expect(localExitDestination(won, 1, 'Percorso_4', 'Percorso_5', blocks)).toBe('Percorso_5')
    const percorso6 = getLocalMap('Percorso_6')!
    expect(localMapArrival(percorso6, ['Percorso_4'], 1)).toBe(localMapArrival(percorso6, ['Percorso_5'], 1))
  })
  it('fra Cagliari e Palermo si va in nave; il Percorso 8 si riapre dopo il risveglio dell’Etna', () => {
    expect(isMainMapSeaRoute('Palermo', 'Cagliari')).toBe(true)
    expect(getAdjacentMainMapNodes('Cagliari')).toContain('Palermo')
    // Notte del 7 dicembre: la nave parte solo dopo Ettore e Marco Cugia (e, dall'8 dicembre, dopo la palestra di Cagliari).
    expect(mainRoadBlock(blocks, context({ gyms: [253] }), 'Cagliari', 'Palermo', MAIN_MAP_BLOCK_ID)?.id).toBe('doc-nave-palermo-dopo-ettore-e-marco')
    expect(mainRoadBlock(blocks, context({ gyms: [253], completed: ['doc-cagliari-ettore', 'doc-cagliari-marco-cugia'] }), 'Cagliari', 'Palermo', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock(blocks, context(), 'Cagliari', 'Percorso_8', MAIN_MAP_BLOCK_ID)?.id).toBe('doc-percorso-8-chiuso-fino-all-etna')
    expect(mainRoadBlock(blocks, context({ gyms: [253], completed: ['doc-nascondiglio-team-towers-risveglio'] }), 'Palermo', 'Percorso_8', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    const cagliari = getLocalMap('Cagliari')!, palermo = getLocalMap('Palermo')!
    expect(Object.values(builtInExits(cagliari))).toContain('Palermo')
    expect(Object.values(builtInExits(palermo))).toContain('Cagliari')
  })
  it('sul Percorso 9 il cartiglio «Palermo» non finisce sotto il pallino vicino (sera del 7 dicembre)', () => {
    const map = getLocalMap('Percorso_9')!
    const exit = map.nodes.find((node) => node.label === 'Punto 1')!
    expect(exitLabelPlacement(exit, map.nodes, 'Palermo').side).not.toBe('ovest')
    const venezia = getLocalMap('Venezia')!
    for (const [nodeId, place] of Object.entries(builtInExits(venezia))) {
      const node = venezia.nodes.find((entry) => entry.id === nodeId)!
      expect(['est', 'ovest', 'nord', 'sud']).toContain(exitLabelPlacement(node, venezia.nodes, place).side)
    }
  })
  it('Milano ha le uscite verso i Percorsi 2 e 3', () => {
    const exits = Object.values(builtInExits(getLocalMap('Milano')!))
    expect(exits).toEqual(expect.arrayContaining(['Percorso_2', 'Percorso_3']))
  })
})
