import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { canAccessSecretLocation } from '@/data/secretLocation'
import { closedPlaceOf, mainRoadBlock } from '@/engine/roadBlocks'
import { BUILT_IN_ROAD_BLOCKS } from '../builtInCatalog'
import { MAIN_MAP_BLOCK_ID } from '../types'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import type { BattleCheckpoint } from '@/types'
import { DOCUMENT_CONTENT } from '../documentCatalog'
import { useInteractionStore } from '../interactionStore'
import { emptyInteractionProgress } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

// 7 dicembre 2026 (richiesta dell'utente): dopo Luca e Matteo i teletrasporti dell'Etna portano ai Draghi Leggendari,
// da sconfiggere senza cattura; poi il ritorno all'uscita dell'Etna, l'epilogo e l'Abbonamento.
const store = () => useGameStore.getState()
const ended = (outcome: 'vittoria' | 'sconfitta'): BattleCheckpoint => ({ version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome, evolutions: [], rivalMessages: [] })
const doc = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!
const etna = getLocalMap('Nascondiglio_Team_Towers')!
const RISVEGLIO = 'doc-nascondiglio-team-towers-risveglio'

function at(playerId: 1 | 2, mapId: string, nodeId: string) {
  useGameStore.setState({
    [`posizione${playerId}`]: { mappaId: 'mappa-principale', luogo: mapId, x: 0, y: 0, direzione: 'S' },
    [`posizioniLocali${playerId}`]: { ...store()[playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'], [mapId]: nodeId },
    giocatoreAttivo: playerId, turnoOverworld: { giocatoreAttivo: playerId, azioniRimaste: 2 },
    scenaCorrente: { scena: 'percorso', payload: { luogo: mapId } },
  })
}
function interact(playerId: 1 | 2, id: string) {
  const definition = doc(id)
  at(playerId, definition.mapId, definition.nodeId)
  return store().eseguiInterazioneConfigurata(playerId, id)
}
function win() {
  store().aggiornaBattaglia({ checkpoint: ended('vittoria'), pokemonB: { ...store().battaglia!.pokemonB, hp: 0 } })
  return store().concludiBattaglia('vittoria')
}

beforeEach(() => {
  store().reset()
  const state = store()
  const team = (species: number) => Array.from({ length: 6 }, (_, index) => ({ ...creaIstanza(species, 50)!, istanzaId: `p-${species}-${index}` }))
  useGameStore.setState({
    giocatore1: { ...state.giocatore1, nome: 'Maggi', squadra: team(1), inventario: { sacchettino: 5 } },
    giocatore2: { ...state.giocatore2, nome: 'Melia', squadra: team(5), inventario: { sacchettino: 5 } },
    interactionProgress: { ...emptyInteractionProgress(), completedShared: [RISVEGLIO] },
  })
  useInteractionStore.setState({ interactions: [...DOCUMENT_CONTENT.interactions], roadBlocks: [] })
})

describe('epilogo dell’Etna', () => {
  it('ogni giocatore ha la sua piattaforma di teletrasporto', () => {
    expect(doc('doc-nascondiglio-team-towers-teletrasporto-mulinello')).toMatchObject({ requirements: { playerId: 1 }, action: { kind: 'travel', mapId: 'Percorso_8' } })
    expect(doc('doc-nascondiglio-team-towers-teletrasporto-vesuvio')).toMatchObject({ requirements: { playerId: 2 }, action: { kind: 'travel', mapId: 'Leggendario_Percorso_12' } })
    expect(interact(2, 'doc-nascondiglio-team-towers-teletrasporto-mulinello').ok).toBe(false)
  })

  it('Maggi raggiunge il Mulinello, sconfigge Ao-shin senza poterlo catturare e torna all’uscita dell’Etna', () => {
    expect(interact(1, 'doc-nascondiglio-team-towers-teletrasporto-mulinello')).toMatchObject({ ok: true })
    expect(store().posizione1.luogo).toBe('Percorso_8')
    expect(interact(1, 'doc-percorso-8-drago-mulinello')).toMatchObject({ ok: true })
    const battle = store().battaglia!
    expect(battle).toMatchObject({ tipo: 'Selvatico', catturaVietata: true, pokemonB: { specieId: 107, livello: 55 } })
    expect(store().concludiCattura(1, battle.pokemonB, { checkpoint: ended('vittoria') })).toBe(false)
    expect(win().ok).toBe(true)
    expect(store().interactionProgress.completedShared).toContain('doc-percorso-8-drago-mulinello')
    expect(store().giocatore1.squadra.some((pokemon) => pokemon.specieId === 107)).toBe(false)
    expect(interact(1, 'doc-percorso-8-ritorno-etna')).toMatchObject({ ok: true })
    expect(store().posizione1.luogo).toBe(etna.id)
    expect(store().posizioniLocali1[etna.id]).toBe(etna.nodes.find((node) => node.label === 'Punto 1')!.id)
  })

  it('Melia raggiunge il luogo leggendario del Vesuvio, che resta accessibile, e sconfigge Aka-shin', () => {
    expect(interact(2, 'doc-nascondiglio-team-towers-teletrasporto-vesuvio')).toMatchObject({ ok: true })
    expect(store().posizione2.luogo).toBe('Leggendario_Percorso_12')
    expect(canAccessSecretLocation(store().giocatore2, store().posizione2)).toBe(true)
    expect(interact(2, 'doc-leggendario-percorso-12-drago-vesuvio')).toMatchObject({ ok: true })
    expect(store().battaglia).toMatchObject({ catturaVietata: true, pokemonB: { specieId: 108 } })
    expect(win().ok).toBe(true)
    expect(store().scenaCorrente).toEqual({ scena: 'percorso', payload: { luogo: 'Leggendario_Percorso_12' } })
  })

  it('dal luogo leggendario del Vesuvio si esce anche prima della Lega, ma da fuori non si entra', () => {
    const door = BUILT_IN_ROAD_BLOCKS.find((block) => block.id === 'porta-leggendario-percorso-12')!
    expect(closedPlaceOf(door)).toBe('Leggendario_Percorso_12')
    const context = { gymIds: new Set<number>(), leagueWon: false, isCompleted: () => false }
    expect(mainRoadBlock([door], context, 'Leggendario_Percorso_12', 'Percorso_12', MAIN_MAP_BLOCK_ID)).toBeUndefined()
    expect(mainRoadBlock([door], context, 'Percorso_12', 'Leggendario_Percorso_12', MAIN_MAP_BLOCK_ID)?.id).toBe(door.id)
  })

  it('l’epilogo e l’Abbonamento arrivano solo dopo entrambi i Draghi', () => {
    expect(interact(1, 'doc-nascondiglio-team-towers-epilogo-arresto').ok).toBe(false)
    useGameStore.setState({ interactionProgress: { ...emptyInteractionProgress(), completedShared: [RISVEGLIO, 'doc-percorso-8-drago-mulinello'] } })
    expect(interact(1, 'doc-nascondiglio-team-towers-epilogo-arresto').ok).toBe(false)
    useGameStore.setState({ interactionProgress: { ...emptyInteractionProgress(), completedShared: [RISVEGLIO, 'doc-percorso-8-drago-mulinello', 'doc-leggendario-percorso-12-drago-vesuvio'] } })
    expect(interact(1, 'doc-nascondiglio-team-towers-epilogo-arresto').ok).toBe(true)
    expect(interact(1, 'doc-nascondiglio-team-towers-abbonamento').ok).toBe(true)
    expect(interact(2, 'doc-nascondiglio-team-towers-abbonamento').ok).toBe(true)
    expect(store().giocatore1.inventario['abbonamento-spostamenti']).toBe(1)
    expect(store().giocatore2.inventario['abbonamento-spostamenti']).toBe(1)
  })
})
