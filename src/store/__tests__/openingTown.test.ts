import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OPENING_LABORATORY_NODE, OPENING_TOWN_ID, isOpeningPhase, openingResumeScene } from '@data/openingTown'
import { getLocalMap } from '@data/localMaps'
import { creaIstanza, useGameStore } from '@store/gameStore'
import { builtInExits } from '@data/localMapExits'
import { OPENING_DUEL_ID, isOpeningDuelDone } from '@/interactions/openingDuel'
import type { EsitoBattaglia } from '@/engine/battleEngine'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})

const store = () => useGameStore.getState()

/** Un turno a Pordenone: due movimenti e poi il passaggio all'altro giocatore. */
function walk(playerId: 1 | 2, nodes: string[]) {
  for (const node of nodes) expect(store().muoviAvatarMappaLocale(playerId, OPENING_TOWN_ID, node), `${playerId} → ${node}`).toBe(true)
}

describe('apertura a Pordenone (28 novembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    expect(store().avviaAperturaPordenone()).toBe(true)
  })

  it('la nuova partita comincia nelle case dei giocatori, prima del laboratorio', () => {
    const state = store()
    expect(state.scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: OPENING_TOWN_ID } })
    expect(state.posizione1.luogo).toBe(OPENING_TOWN_ID)
    expect(state.posizione2.luogo).toBe(OPENING_TOWN_ID)
    expect(state.posizioniLocali1[OPENING_TOWN_ID]).toBe('n1')
    expect(state.posizioniLocali2[OPENING_TOWN_ID]).toBe('n2')
    expect(state.turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(isOpeningPhase(state)).toBe(true)
    // Dal punto di vista della rete il laboratorio dista due strade da ciascuna casa.
    const map = getLocalMap(OPENING_TOWN_ID)!
    expect(map.roads.some(road => road.from === 'n3' && road.to === OPENING_LABORATORY_NODE)).toBe(true)
    expect(map.roads.some(road => road.from === 'n4' && road.to === OPENING_LABORATORY_NODE)).toBe(true)
  })

  it('il laboratorio si apre solo quando entrambi sono arrivati al Punto 5', () => {
    walk(1, ['n3', 'n5'])
    expect(store().entraNelLaboratorioIniziale()).toBe(false)
    expect(openingResumeScene(store())).toEqual({ scena: 'citta', payload: { luogo: OPENING_TOWN_ID } })
    expect(store().passaTurnoMappaLocale()).toBe(true)
    walk(2, ['n4', 'n5'])
    expect(openingResumeScene(store())).toEqual({ scena: 'laboratorio' })
    expect(store().entraNelLaboratorioIniziale()).toBe(true)
    expect(store().scenaCorrente.scena).toBe('laboratorio')
    // Dopo gli starter la mappa principale riparte dal giocatore 1 con il turno intero.
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(store().giocatoreAttivo).toBe(1)
  })

  it('dopo gli starter Pordenone non si riapre: è il punto di partenza della mappa principale', () => {
    expect(store().apriMappaLocale(1, OPENING_TOWN_ID)).toBe(true)
    const starter = creaIstanza(1, 5)!
    useGameStore.setState(state => ({ giocatore1: { ...state.giocatore1, squadra: [starter] } }))
    expect(isOpeningPhase(store())).toBe(false)
    expect(store().apriMappaLocale(1, OPENING_TOWN_ID)).toBe(false)
    expect(store().entraNelLaboratorioIniziale()).toBe(false)
  })

  it('i salvataggi precedenti senza posizioni a Pordenone riprendono dal laboratorio', () => {
    store().reset()
    expect(isOpeningPhase(store())).toBe(false)
    expect(openingResumeScene(store())).toEqual({ scena: 'laboratorio' })
  })
})

describe('prima sfida di Pordenone (5 dicembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    expect(store().avviaAperturaPordenone()).toBe(true)
    walk(1, ['n3', 'n5'])
    expect(store().passaTurnoMappaLocale()).toBe(true)
    walk(2, ['n4', 'n5'])
    expect(store().entraNelLaboratorioIniziale()).toBe(true)
    expect(store().scegliStarter(1)).toBe(true)
    expect(store().scegliStarter(5)).toBe(true)
  })

  /** Chiude la battaglia come fa la scena: checkpoint concluso con l'esito, poi il risultato. */
  function finish(outcome: EsitoBattaglia) {
    const battle = store().battaglia!
    store().aggiornaBattaglia({ checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome, evolutions: [], rivalMessages: [] } })
    expect(battle.duello).toMatchObject({ sfidante: 1, avversario: 2 })
    const result = store().concludiBattaglia(outcome)
    expect(result.ok, result.message).toBe(true)
    return result
  }

  it.each(['vittoria', 'sconfitta'] as const)('dopo il laboratorio parte la sfida; con %s entrambi salgono al livello 6', (outcome) => {
    expect(store().avviaSfidaIniziale().ok).toBe(true)
    const battle = store().battaglia!
    expect(store().scenaCorrente.scena).toBe('battaglia')
    expect(battle.tipo).toBe('PVP')
    expect(battle.pokemonA.specieId).toBe(1)
    expect(battle.pokemonB.specieId).toBe(5)
    expect(battle.luogoRitorno).toBe(OPENING_TOWN_ID)
    expect(store().avviaSfidaIniziale().ok).toBe(false)

    expect(finish(outcome).message).toMatch(/livello 6/)
    const state = store()
    for (const player of [state.giocatore1, state.giocatore2]) {
      expect(player.squadra).toHaveLength(1)
      expect(player.squadra[0].livello).toBe(6)
      expect(player.squadra[0].hp).toBeGreaterThan(0)
    }
    expect(state.giocatore1.monete).toBe(0)
    expect(isOpeningDuelDone(state.interactionProgress)).toBe(true)
    expect(state.interactionProgress.completedShared).toContain(OPENING_DUEL_ID)
    // Si resta a Pordenone, davanti al laboratorio, con il turno intero del giocatore 1.
    expect(state.scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: OPENING_TOWN_ID } })
    expect(state.posizioniLocali1[OPENING_TOWN_ID]).toBe(OPENING_LABORATORY_NODE)
    expect(state.posizioniLocali2[OPENING_TOWN_ID]).toBe(OPENING_LABORATORY_NODE)
    expect(state.turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(state.giocatoreAttivo).toBe(1)
    // La sfida non si ripete e Pordenone si riapre anche per l'altro giocatore.
    expect(store().avviaSfidaIniziale().ok).toBe(false)
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().apriMappaLocale(2, OPENING_TOWN_ID)).toBe(true)
  })

  it('il pallino più in basso di Pordenone porta a Venezia', () => {
    const map = getLocalMap(OPENING_TOWN_ID)!
    const lowest = [...map.nodes].sort((a, b) => b.y - a.y)[0]
    expect(lowest.id).toBe('n9')
    expect(builtInExits(map)).toEqual({ n9: 'Venezia' })
  })

  it('senza la sfida Pordenone resta chiusa, come nei salvataggi precedenti', () => {
    expect(isOpeningDuelDone(store().interactionProgress)).toBe(false)
    expect(store().apriMappaLocale(1, OPENING_TOWN_ID)).toBe(false)
  })
})

