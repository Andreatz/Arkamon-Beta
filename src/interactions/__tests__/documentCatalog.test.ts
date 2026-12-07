import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALLENATORI } from '@/data'
import { getLocalMap } from '@/data/localMaps'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import { BUILT_IN_INTERACTIONS, BUILT_IN_REVISION, BUILT_IN_ROAD_BLOCKS, mergeDocumentContent } from '../builtInCatalog'
import { DOCUMENT_CONTENT, DOCUMENT_REVISION } from '../documentCatalog'
import { useInteractionStore } from '../interactionStore'
import { MAX_CATALOG_INTERACTIONS, normalizeInteractionProgress, validateCatalog } from '../schema'
import { resolveConfiguredInteraction } from '../runtime'
import { emptyInteractionProgress, type InteractionDefinition, type RoadBlockDefinition } from '../types'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

const store = () => useGameStore.getState()
const fresh = () => ({ interactions: structuredClone([...BUILT_IN_INTERACTIONS]) as InteractionDefinition[], roadBlocks: structuredClone([...BUILT_IN_ROAD_BLOCKS]) as RoadBlockDefinition[] })
const byId = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!

describe('contenuti del documento INTERAZIONI (1° dicembre 2026)', () => {
  it('con i contenuti del gioco superano la validazione dell’editor Admin', () => {
    const merged = mergeDocumentContent(fresh(), DOCUMENT_CONTENT)
    const result = validateCatalog({ version: 1, ...merged })
    expect(result.error).toBeUndefined()
    expect(merged.interactions.length).toBeLessThanOrEqual(MAX_CATALOG_INTERACTIONS)
    expect(DOCUMENT_REVISION).toBeGreaterThan(BUILT_IN_REVISION)
  })

  it('mette ogni allenatore del Database sulla sua mappa, tranne quelli senza posto nel documento', () => {
    const placed = DOCUMENT_CONTENT.interactions.flatMap((entry) => entry.action.kind === 'trainer' ? [entry.action.trainerId] : [])
    expect(new Set(placed).size).toBe(placed.length)
    const missing = ALLENATORI.filter((trainer) => !placed.includes(trainer.id)).map((trainer) => trainer.id)
    // Trono e Veronica (Civitavecchia) non compaiono nel documento; i Superquattro e il Campione sono nella Lega.
    expect(missing).toEqual([243, 244, 332, 333, 334, 335, 336, 337, 338, 339, 340])
  })

  it('la seconda parte del Percorso 15 e il Nascondiglio usano allenatori e cespugli del Database', () => {
    const part2 = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Via_Vittoria_3')
    expect(part2.filter((entry) => entry.action.kind === 'trainer')).toHaveLength(12)
    expect(part2.filter((entry) => entry.action.kind === 'bush').map((entry) => entry.action.kind === 'bush' && entry.action.bush).join('')).toBe('GHIJKLMNOP')
    expect(DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Nascondiglio_Team_Towers' && entry.action.kind === 'trainer')).toHaveLength(10)
  })

  it('le pitture dei Percorsi 13–15 sono quelle del documento', () => {
    expect(getLocalMap('Percorso_13')?.image).toBe('/maps/Percorso_13.webp')
    expect(getLocalMap('Percorso_14')?.image).toBe('/maps/Percorso_14.webp')
    expect(getLocalMap('Percorso_15')?.image).toBe('/maps/Percorso_15-1.webp')
    // Vincent al Punto 5 del Percorso 14, Mattia al Punto 9 del Percorso 13.
    const label = (entry: InteractionDefinition) => getLocalMap(entry.mapId)!.nodes.find((node) => node.id === entry.nodeId)!.label
    expect(label(byId('doc-percorso-14-vincent'))).toBe('Punto 5')
    expect(label(byId('doc-percorso-13-mattia'))).toBe('Punto 9')
  })

  it('la postazione del codice riceve i luogotenenti solo se la regia non l’ha cambiata', () => {
    const untouched = mergeDocumentContent(fresh(), DOCUMENT_CONTENT)
    expect(untouched.interactions.find((entry) => entry.id === 'nascondiglio-postazione-codice')!.requirements.completedInteractions).toHaveLength(8)
    const edited = fresh()
    edited.interactions[0] = { ...edited.interactions[0], title: 'Tastierino della regia' }
    const kept = mergeDocumentContent(edited, DOCUMENT_CONTENT)
    expect(kept.interactions.find((entry) => entry.id === 'nascondiglio-postazione-codice')).toEqual(edited.interactions[0])
  })
})

describe('lo store riceve i contenuti del documento una sola volta', () => {
  beforeEach(() => {
    useInteractionStore.setState({ ...fresh(), builtInRevision: BUILT_IN_REVISION })
  })

  it('li aggiunge, segna la revisione e non ripristina le voci eliminate dopo', () => {
    expect(useInteractionStore.getState().applyDocumentContent(DOCUMENT_CONTENT)).toBeNull()
    const state = useInteractionStore.getState()
    expect(state.builtInRevision).toBe(DOCUMENT_REVISION)
    expect(state.interactions).toHaveLength(BUILT_IN_INTERACTIONS.length + DOCUMENT_CONTENT.interactions.length)
    expect(state.roadBlocks.map((entry) => entry.id)).toContain('doc-etna-posto-di-blocco')
    expect(state.removeInteraction('doc-venezia-cinema')).toBeNull()
    expect(useInteractionStore.getState().applyDocumentContent(DOCUMENT_CONTENT)).toBeNull()
    expect(useInteractionStore.getState().interactions.some((entry) => entry.id === 'doc-venezia-cinema')).toBe(false)
    expect(JSON.parse(useInteractionStore.getState().exportCatalog()).builtInRevision).toBe(DOCUMENT_REVISION)
  })
})

describe('azzeramento della revisione 6 (4 dicembre 2026)', () => {
  it('un catalogo salvato prima riparte dai soli contenuti del gioco, ognuno sul suo pallino', () => {
    const old = mergeDocumentContent(fresh(), DOCUMENT_CONTENT)
    const moved = { ...old.interactions[5], nodeId: 'n1', title: 'Spostata dalla regia' }
    const extra = { ...old.interactions[6], id: 'regia-vecchia-voce' }
    useInteractionStore.setState({ interactions: [moved, extra, ...old.interactions.slice(7)], roadBlocks: old.roadBlocks.slice(1), builtInRevision: 5 })
    expect(useInteractionStore.getState().applyDocumentContent(DOCUMENT_CONTENT)).toBeNull()
    const state = useInteractionStore.getState()
    expect(state.builtInRevision).toBe(DOCUMENT_REVISION)
    expect(state.interactions).toEqual(old.interactions)
    expect(state.roadBlocks).toEqual(old.roadBlocks)
    // Dopo l'azzeramento le modifiche della regia restano.
    expect(state.removeInteraction('doc-venezia-cinema')).toBeNull()
    expect(useInteractionStore.getState().applyDocumentContent(DOCUMENT_CONTENT)).toBeNull()
    expect(useInteractionStore.getState().interactions.some((entry) => entry.id === 'doc-venezia-cinema')).toBe(false)
  })
})

describe('esito privato e luoghi alias in partita', () => {
  beforeEach(() => {
    store().reset()
    useInteractionStore.setState({ ...mergeDocumentContent(fresh(), DOCUMENT_CONTENT), builtInRevision: DOCUMENT_REVISION })
  })
  function standOn(entry: InteractionDefinition, coins = 1000) {
    const state = store()
    useGameStore.setState({
      giocatore1: { ...state.giocatore1, monete: coins, squadra: [creaIstanza(1, 70)!] },
      posizione1: { mappaId: 'mappa-principale', luogo: entry.mapId, x: 0, y: 0, direzione: 'S' },
      posizioniLocali1: { [entry.mapId]: entry.nodeId },
      giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      scenaCorrente: { scena: 'citta', payload: { luogo: entry.mapId } },
      interactionProgress: emptyInteractionProgress(),
    })
  }

  it('il giornale mostra l’articolo solo a chi lo compra', () => {
    const edicola = byId('doc-venezia-edicola')
    expect(edicola.dialogue).not.toContain('Milano, tumulti')
    standOn(edicola)
    const result = store().eseguiInterazioneConfigurata(1, edicola.id)
    expect(result.ok).toBe(true)
    expect(result.message).toContain('Milano, tumulti')
    expect(store().giocatore1.monete).toBe(800)
    expect(store().interactionProgress.log1[store().interactionProgress.log1.length - 1]?.message).toContain('Milano, tumulti')
  })

  it('un allenatore della Parte 2 del Percorso 15 avvia la sua battaglia', () => {
    const gregorio = byId('doc-via-vittoria-3-gregorio')
    standOn(gregorio)
    useGameStore.setState({ scenaCorrente: { scena: 'percorso', payload: { luogo: gregorio.mapId } } })
    const result = store().eseguiInterazioneConfigurata(1, gregorio.id)
    expect(result.ok).toBe(true)
    expect(store().battaglia?.allenatoreId).toBe(318)
  })

  it('la visita a casa di Asso abilita gli incontri del Mercato Nero anche all’altro giocatore', () => {
    const home = byId('doc-torino-casa-asso')
    standOn(home)
    expect(store().eseguiInterazioneConfigurata(1, home.id).ok).toBe(true)
    expect(store().interactionProgress.completedShared).toContain(home.id)
    expect(normalizeInteractionProgress({ completed1: [home.id] }).completedShared).toContain(home.id)
    const eddy = byId('doc-torino-eddy'), paz = byId('doc-torino-paz')
    useGameStore.setState((state) => ({
      giocatore2: { ...state.giocatore2, squadra: [creaIstanza(5, 24)!] }, posizione2: state.posizione1,
      posizioniLocali2: { Torino: eddy.nodeId }, giocatoreAttivo: 2, turnoOverworld: { giocatoreAttivo: 2, azioniRimaste: 2 },
    }))
    expect(resolveConfiguredInteraction(store(), eddy, 2).message).toContain('l’altro giocatore')
    useGameStore.setState({ posizioniLocali1: { Torino: eddy.nodeId } })
    expect(resolveConfiguredInteraction(store(), eddy, 2).patch?.battaglia?.allenatoreId).toBe(231)
    expect(resolveConfiguredInteraction(store(), paz, 2).patch?.battaglia?.allenatoreId).toBe(232)
  })

  it('Affare o Fuffa dà la ricevuta soltanto con un successo e permette di ritentare', () => {
    const flyer = byId('doc-milano-volantino-1')
    standOn(flyer)
    useGameStore.setState((state) => ({ giocatore1: { ...state.giocatore1, inventario: { volantino: 1 } } }))
    expect(flyer).toMatchObject({ title: 'Affare o Fuffa?', dialogue: '' })
    const failure = resolveConfiguredInteraction(store(), flyer, 1, () => .49)
    expect(failure.message).toContain('fallita')
    expect(failure.patch?.giocatore1?.inventario).toEqual({ volantino: 1 })
    expect(failure.patch?.interactionProgress?.completed1).toEqual([])
    const success = resolveConfiguredInteraction(store(), flyer, 1, () => .5)
    expect(success.message).toContain('riuscita')
    expect(success.patch?.giocatore1?.inventario).toEqual({ volantino: 0, 'volantino-consegnato': 1 })
    expect(success.patch?.interactionProgress).toMatchObject({ completed1: [flyer.id], heldTurns1: 2 })
    const dice = vi.spyOn(Math, 'random').mockReturnValueOnce(.5)
    try {
      expect(store().eseguiInterazioneConfigurata(1, flyer.id).ok).toBe(true)
      expect(store().avvisoInterazione).toContainEqual({ playerId: 1, title: 'Affare o Fuffa?', message: expect.stringContaining('riuscita') })
    } finally { dice.mockRestore() }
  })
})
