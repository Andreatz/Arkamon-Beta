import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALLENATORI, getPokemon } from '@/data'
import { closedPlaceOf, mainRoadBlock } from '@/engine/roadBlocks'
import { esperienzaDaCattura } from '@/engine/sharedExperience'
import { latoBTiraObbedienza, tiroObbedienza, èFormaLuce } from '@/engine/fusion'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import { DOCUMENT_CONTENT } from '../documentCatalog'
import { useInteractionStore } from '../interactionStore'
import { roadBlockContextFor } from '../roadBlockRuntime'
import { interactionRequirementMessage } from '../runtime'
import { emptyInteractionProgress, MAIN_MAP_BLOCK_ID } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

// 7 dicembre 2026 (notte, richieste dell'utente): cattura, forme «(luce)», Axolux e interazioni del documento.
const store = () => useGameStore.getState()
const doc = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!
const GYMS = ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra').map((trainer) => trainer.id)

function at(playerId: 1 | 2, mapId: string, nodeId: string) {
  useGameStore.setState({
    [`posizione${playerId}`]: { mappaId: 'mappa-principale', luogo: mapId, x: 0, y: 0, direzione: 'S' },
    [`posizioniLocali${playerId}`]: { ...store()[playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'], [mapId]: nodeId },
    giocatoreAttivo: playerId, turnoOverworld: { giocatoreAttivo: playerId, azioniRimaste: 2 },
    scenaCorrente: { scena: 'citta', payload: { luogo: mapId } },
  })
}

beforeEach(() => {
  store().reset()
  const state = store()
  useGameStore.setState({
    giocatore1: { ...state.giocatore1, nome: 'Maggi', squadra: [creaIstanza(1, 30)!] },
    giocatore2: { ...state.giocatore2, nome: 'Melia', squadra: [creaIstanza(5, 30)!] },
    interactionProgress: emptyInteractionProgress(),
  })
  useInteractionStore.setState({ interactions: [...DOCUMENT_CONTENT.interactions], roadBlocks: [] })
})

describe('regole della notte del 7 dicembre', () => {
  it('con la cattura l’Arkamon in campo sale di un livello ed evolve subito', () => {
    const attivo = { ...creaIstanza(1, 14)!, istanzaId: 'a' }
    const altro = { ...creaIstanza(5, 12)!, istanzaId: 'b' }
    const catturato = { ...creaIstanza(13, 10)!, istanzaId: 'c' }
    const result = esperienzaDaCattura([attivo, altro], 'a', catturato, true)
    expect(result.guadagno?.dopo.livello).toBe(15)
    expect(result.guadagno?.evoluta).toBe(true)
    expect(result.squadra.find((pokemon) => pokemon.istanzaId === 'b')).toEqual(altro)
    // La fascia di dieci livelli conta anche il catturato che entra in squadra.
    const basso = { ...creaIstanza(13, 5)!, istanzaId: 'd' }
    expect(esperienzaDaCattura([{ ...attivo, livello: 15 }], 'a', basso, true).guadagno).toBeNull()
    expect(esperienzaDaCattura([{ ...attivo, livello: 15 }], 'a', basso, false).guadagno?.dopo.livello).toBe(16)
  })

  it('le forme «(luce)» obbediscono una volta su tre (d6: 5–6), gli altri sempre', () => {
    expect(èFormaLuce(131)).toBe(true)
    expect(èFormaLuce(1)).toBe(false)
    const roll = (face: number) => () => (face - 1) / 6
    expect(tiroObbedienza(131, roll(4))).toEqual({ obbedisce: false, tiro: 4 })
    expect(tiroObbedienza(131, roll(5))).toEqual({ obbedisce: true, tiro: 5 })
    expect(tiroObbedienza(1, roll(1))).toEqual({ obbedisce: true, tiro: null })
    // 8 dicembre 2026: tirano anche gli allenatori avversari, non i Superquattro né i selvatici.
    expect(latoBTiraObbedienza({ duello: true })).toBe(true)
    for (const tipo of ['NPC', 'Capopalestra', 'PVP']) expect(latoBTiraObbedienza({ duello: false, tipoAllenatore: tipo })).toBe(true)
    expect(latoBTiraObbedienza({ duello: false, tipoAllenatore: 'Superquattro' })).toBe(false)
    expect(latoBTiraObbedienza({ duello: false })).toBe(false)
  })

  it('Axolux è di tipo Normale', () => {
    expect(getPokemon(130)?.tipo).toBe('Normale')
  })
})

describe('interazioni del documento (notte del 7 dicembre)', () => {
  const blocks = DOCUMENT_CONTENT.roadBlocks
  const context = (completed: string[] = []) => roadBlockContextFor({
    giocatore1: { allenatoriSconfitti: new Set() }, giocatore2: { allenatoriSconfitti: new Set() },
    interactionProgress: { ...emptyInteractionProgress(), completedShared: completed },
    league: { players: { 1: { status: 'idle' }, 2: { status: 'idle' } }, winner: null } as never,
  }, 1)

  it('il Percorso 3 è chiuso fino all’arresto del Team Towers; chi c’è già ne esce', () => {
    expect(mainRoadBlock(blocks, context(), 'Milano', 'Percorso_3', MAIN_MAP_BLOCK_ID)?.id).toBe('doc-percorso-3-chiuso-fino-all-arresto')
    expect(mainRoadBlock(blocks, context(), 'Percorso_3', 'Milano', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock(blocks, context(['doc-nascondiglio-team-towers-epilogo-arresto']), 'Milano', 'Percorso_3', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(closedPlaceOf(blocks.find((block) => block.id === 'doc-percorso-3-chiuso-fino-all-arresto')!)).toBe('Percorso_3')
    expect(closedPlaceOf(blocks.find((block) => block.id === 'doc-nave-palermo-dopo-ettore-e-marco')!)).toBeUndefined()
    expect(doc('doc-percorso-3-alpinista').dialogue).toContain('Voider')
  })

  it('la quest di Triniton parte dalla telefonata del Prof. e finisce col rito di Pordenone', () => {
    expect(doc('doc-nascondiglio-team-towers-chiamata-sigilli').requirements.completedInteractions).toEqual(['doc-nascondiglio-team-towers-abbonamento'])
    for (const id of ['doc-piacenza-gildbird', 'doc-civitavecchia-redkorg', 'doc-reggiocalabria-bluewing'])
      expect(doc(id).requirements.completedInteractions).toContain('doc-nascondiglio-team-towers-chiamata-sigilli')
    expect(doc('doc-piacenza-gildbird').requirements.completedInteractions).toContain('doc-piacenza-fausto-sveglio')
    const rito = doc('doc-pordenone-rito-triniton')
    expect(rito.requirements.completedInteractions).toEqual(['doc-piacenza-gildbird', 'doc-civitavecchia-redkorg', 'doc-reggiocalabria-bluewing'])
    expect(rito.outcome).toContain('Poggio')
  })

  it('l’Arena vuole 5 medaglie per entrambi; Poggio aspetta solo chi ha perso', () => {
    const arena = doc('doc-pescara-arena')
    at(1, arena.mapId, arena.nodeId); at(2, arena.mapId, arena.nodeId); at(1, arena.mapId, arena.nodeId)
    expect(interactionRequirementMessage(store(), arena, 1)).toBe('Servono almeno 5 medaglie.')
    useGameStore.setState({ giocatore1: { ...store().giocatore1, allenatoriSconfitti: new Set(GYMS.slice(0, 5)) } })
    expect(interactionRequirementMessage(store(), arena, 1)).toContain('Melia')
    useGameStore.setState({ giocatore2: { ...store().giocatore2, allenatoriSconfitti: new Set(GYMS.slice(0, 5)) } })
    expect(interactionRequirementMessage(store(), arena, 1)).toBeNull()
    expect(arena.action).toMatchObject({ kind: 'duel', rewards: { loser: { items: { 'sfida-poggio': 1 } } } })

    const poggio = doc('doc-percorso-15-poggio')
    at(1, poggio.mapId, poggio.nodeId)
    expect(interactionRequirementMessage(store(), poggio, 1)).toContain('Appuntamento con Poggio')
    useGameStore.setState({ giocatore1: { ...store().giocatore1, inventario: { 'sfida-poggio': 1 } } })
    expect(interactionRequirementMessage(store(), poggio, 1)).toBeNull()
  })

  it('al Percorso 5 ci sono il Profumo e la Superpozione al pallino 23', () => {
    const items = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Percorso_5' && entry.nodeId === 'n23').map((entry) => entry.reward.items)
    expect(items).toEqual(expect.arrayContaining([{ 'special-scent': 1 }, { 'super-potion': 1 }]))
  })
})
