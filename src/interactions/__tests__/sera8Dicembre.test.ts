import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mainRoadBlock } from '@/engine/roadBlocks'
import { completedTrainerIds, gymCompleted } from '@/engine/gymAttempts'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import { leagueConfigurationOrDefault, leagueConfigurationProblems } from '@/league/leagueModel'
import { nodeKindOf, nodeKinds } from '@/components/map/localNodeKinds'
import { BUILT_IN_ROAD_BLOCKS, mergeDocumentContent, withBuiltInContent } from '../builtInCatalog'
import { DOCUMENT_CONTENT } from '../documentCatalog'
import { roadBlockContextFor } from '../roadBlockRuntime'
import { emptyInteractionProgress, MAIN_MAP_BLOCK_ID } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

// 8 dicembre 2026 (sera, richieste dell'utente).
const store = () => useGameStore.getState()
const doc = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!
const blocks = DOCUMENT_CONTENT.roadBlocks
const league = { players: { 1: { status: 'idle' }, 2: { status: 'idle' } }, winner: null } as never
const context = (player: { allenatoriSconfitti: Set<number>; sconfittePalestra?: Record<number, number> }, completed: string[] = []) =>
  roadBlockContextFor({ giocatore1: player, giocatore2: player, interactionProgress: { ...emptyInteractionProgress(), completed1: completed }, league }, 1)

beforeEach(() => store().reset())

describe('palestre lungo la strada', () => {
  it('senza la palestra di Venezia si arriva al Percorso 1 ma non a Piacenza', () => {
    const fresh = { allenatoriSconfitti: new Set<number>() }
    expect(mainRoadBlock(blocks, context(fresh), 'Venezia', 'Percorso_1', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock(blocks, context(fresh), 'Percorso_1', 'Piacenza', MAIN_MAP_BLOCK_ID)?.id).toBe('palestra-venezia-prima-di-proseguire')
    expect(mainRoadBlock(blocks, context({ allenatoriSconfitti: new Set([203]) }), 'Percorso_1', 'Piacenza', MAIN_MAP_BLOCK_ID)).toBeUndefined()
  })

  it('una palestra persa due volte conta come completata', () => {
    const lost = { allenatoriSconfitti: new Set<number>(), sconfittePalestra: { 203: 2, 220: 1 } }
    expect(gymCompleted(lost, 203)).toBe(true)
    expect(gymCompleted(lost, 220)).toBe(false)
    expect([...completedTrainerIds(lost)]).toEqual([203])
    expect(mainRoadBlock(blocks, context(lost), 'Percorso_1', 'Piacenza', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock(blocks, context(lost), 'Percorso_2', 'Percorso_4', MAIN_MAP_BLOCK_ID)?.id).toBe('palestra-milano-prima-di-proseguire')
    // Anche il Percorso 5 di Asso si apre dopo due sconfitte a Torino.
    expect(mainRoadBlock(blocks, context({ allenatoriSconfitti: new Set([203, 220]), sconfittePalestra: { 233: 2 } }), 'Percorso_6', 'Percorso_5', MAIN_MAP_BLOCK_ID)).toBeUndefined()
  })

  it('da Cagliari non si va a Palermo, né in nave né per il Percorso 8, senza la palestra', () => {
    const before = { allenatoriSconfitti: new Set<number>() }
    expect(mainRoadBlock(blocks, context(before), 'Cagliari', 'Palermo', MAIN_MAP_BLOCK_ID)).toBeDefined()
    const done = context({ allenatoriSconfitti: new Set([253]) }, ['doc-cagliari-ettore', 'doc-cagliari-marco-cugia'])
    expect(mainRoadBlock(blocks, done, 'Cagliari', 'Palermo', MAIN_MAP_BLOCK_ID)).toBeUndefined()
  })
})

describe('leggendari dopo la Via Vittoria', () => {
  const catalog = () => mergeDocumentContent(withBuiltInContent({ interactions: [], roadBlocks: [] }, 0), DOCUMENT_CONTENT)

  it('le porte dei Percorsi 3 e 11 si aprono all’arrivo a Roma; quella del 12 resta legata alla Lega', () => {
    const roads = catalog().roadBlocks
    const fresh = { allenatoriSconfitti: new Set<number>() }
    for (const route of [3, 11]) {
      expect(mainRoadBlock(roads, context(fresh), `Percorso_${route}`, `Leggendario_Percorso_${route}`, MAIN_MAP_BLOCK_ID)).toBeDefined()
      expect(mainRoadBlock(roads, context(fresh, ['doc-roma-fine-via-vittoria']), `Percorso_${route}`, `Leggendario_Percorso_${route}`, MAIN_MAP_BLOCK_ID)).toBeUndefined()
    }
    expect(mainRoadBlock(roads, context(fresh, ['doc-roma-fine-via-vittoria']), 'Percorso_12', 'Leggendario_Percorso_12', MAIN_MAP_BLOCK_ID)).toBeDefined()
  })

  it('una porta modificata dalla regia non viene toccata', () => {
    const edited = BUILT_IN_ROAD_BLOCKS.map((block) => block.id === 'porta-leggendario-percorso-3' ? { ...block, message: 'Regia' } : block)
    const merged = mergeDocumentContent({ interactions: [], roadBlocks: edited }, DOCUMENT_CONTENT)
    expect(merged.roadBlocks.find((block) => block.id === 'porta-leggendario-percorso-3')).toMatchObject({ message: 'Regia', unlock: { league: true } })
    expect(merged.roadBlocks.find((block) => block.id === 'porta-leggendario-percorso-11')?.unlock.anyCompletedInteractions).toHaveLength(2)
  })

  it('Voider e Oniros si catturano al livello 55; l’arrivo a Roma è un evento per ciascun giocatore', () => {
    expect(doc('doc-leggendario-percorso-3-voider').action).toEqual({ kind: 'encounter', speciesId: 110, level: 55 })
    expect(doc('doc-leggendario-percorso-11-oniros').action).toEqual({ kind: 'encounter', speciesId: 109, level: 55 })
    expect(doc('doc-roma-fine-via-vittoria')).toMatchObject({ trigger: 'arrival', requirements: { playerId: 1 } })
    expect(doc('doc-roma-fine-via-vittoria-42')).toMatchObject({ trigger: 'arrival', requirements: { playerId: 2 } })
  })

  it('AnimeeTopi dà anche un Sacchettino Supremo a testa', () => {
    expect(doc('doc-nascondiglio-team-towers-abbonamento')).toMatchObject({ scope: 'player', reward: { items: { 'abbonamento-spostamenti': 1, masterball: 1 } } })
  })
})

describe('Lega e laboratorio', () => {
  it('senza configurazione dell’Admin la Lega usa il Database ed è pronta', () => {
    const config = leagueConfigurationOrDefault(null, 9)
    expect(config).not.toBeNull()
    expect(leagueConfigurationProblems(config)).toEqual([])
    expect(config).toMatchObject({ defeat: 'restart', championEnabled: true })
    expect(config!.opponents2).toHaveLength(4)
  })

  it('si entra nella Lega anche dalla Lega di Roma', () => {
    const state = store()
    const all = new Set([203, 220, 233, 242, 253, 258, 287, 296])
    useGameStore.setState({ giocatore1: { ...state.giocatore1, squadra: [creaIstanza(2, 60)!], allenatoriSconfitti: all }, rivaleStarterId: 9,
      posizione1: { mappaId: 'mappa-principale', luogo: 'Lega_Roma', x: 0, y: 0, direzione: 'S' }, giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 } })
    const result = store().iniziaLega()
    expect(result).toMatchObject({ ok: true })
    expect(store().league.config?.defeat).toBe('restart')
    expect(store().battaglia?.leagueBattle).toBeDefined()
  })

  it('la moneta decide chi sceglie per primo; il rivale prende lo starter rimasto', () => {
    expect(store().scegliStarter(5, 2)).toBe(true)
    expect(store().giocatore2.squadra[0].specieId).toBe(5)
    expect(store().giocatoreAttivo).toBe(1)
    expect(store().scegliStarter(9, 2)).toBe(true)
    expect(store().giocatore1.squadra[0].specieId).toBe(9)
    expect(store().rivaleStarterId).toBe(1)
  })
})

describe('segnalini e sfide', () => {
  it('Lega, viaggi, oggetti a terra ed edicole hanno il loro segnalino', () => {
    const gym = () => false
    expect(nodeKindOf({ kind: 'travel', mapId: 'Roma', nodeId: 'n1' }, gym)).toBe('travel')
    expect(nodeKindOf({ kind: 'dialogue' }, gym, 'Oggetto a terra: Pozione')).toBe('item')
    expect(nodeKindOf({ kind: 'dialogue' }, gym, 'Edicola')).toBe('news')
    expect(nodeKindOf({ kind: 'dialogue' }, gym, 'Ingresso della Lega')).toBe('league')
    expect(nodeKinds([doc('doc-roma-ingresso-lega')], gym)).toEqual({ [doc('doc-roma-ingresso-lega').nodeId]: 'league' })
  })
})
