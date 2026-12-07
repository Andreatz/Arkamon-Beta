import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calcolaHPMax } from '@/engine/battleEngine'
import { getLocalMap } from '@/data/localMaps'
import { getAllenatore } from '@/data/index'
import { GAME_SAVE_STORAGE_KEY, initialGameSave, serializeGameState } from '@/save/gamePersistence'
import { cancelPendingRecoveryCopy, useSaveWriteStatus } from '@/save/durableWrites'
import { useBackupRestoreRecoveryStatus } from '@/save/restoreJournal'
import * as ownership from '@/session/sessionOwnership'
import type { BattleCheckpoint, PokemonIstanza, StatoBattaglia } from '@/types'
import { useGameStore } from '../gameStore'

const disk = vi.hoisted(() => {
  const values = new Map<string, string>(), writes: string[] = [], blocked = new Set<string>()
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { writes.push(key); if (blocked.has(key)) throw new Error('QuotaExceededError'); values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) } })
  return { values, writes, blocked }
})
const pokemon = (id: string, level: number, hp: number): PokemonIstanza => ({ istanzaId: id, nome: id, specieId: 1, livello: level, hp, xp: 0 })
const ended: BattleCheckpoint = { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended',
  openingComplete: true, outcome: 'vittoria', evolutions: [], rivalMessages: [] }
const writes = () => disk.writes.filter(key => key === GAME_SAVE_STORAGE_KEY).length
// 21 novembre 2026: la squadra che ha combattuto torna a HP pieni e senza status.
const healed = ({ stato: _status, ...p }: PokemonIstanza): PokemonIstanza => ({ ...p, hp: calcolaHPMax(p) })

function fixture(reverse = false) {
  const initial = initialGameSave(), a = pokemon('higher-first', 10, 0), b = pokemon('lower-second', 5, 12)
  const finalA = { ...a, livello: 11, hp: 11, stato: { tipo: 'Paralizzato' as const, turniRimanenti: -1 } }
  const finalB = { ...b, livello: 6, hp: 0, stato: { tipo: 'Addormentato' as const, turniRimanenti: 2 } }
  const team = reverse ? [b, a] : [a, b], result = reverse ? [finalB, finalA] : [finalA, finalB]
  const enemy = pokemon('interaction-prize-1-0', 5, 0)
  const battle: StatoBattaglia = { tipo: 'NPC', allenatoreId: 202, pokemonA: finalA, pokemonB: enemy, squadraA: result,
    squadraB: [enemy], hpMaxA: calcolaHPMax(finalA), hpMaxB: calcolaHPMax(enemy), turnoCorrente: 'A',
    luogoRitorno: 'Venezia', log: [], evoluzioneInAttesa: null, checkpoint: ended }
  useGameStore.setState({ ...initial, challengeContext: null, campaignRevision: 0, teamRuleMessage: null,
    giocatore1: { ...initial.giocatore1, squadra: team, monete: 300, inventario: { revive: 0, masterball: 3 } },
    battaglia: battle, scenaCorrente: { scena: 'battaglia' },
    interactionProgress: { ...initial.interactionProgress, pendingBattle: { interactionId: 'prize', playerId: 1, title: 'Sfida speciale',
      mapId: 'Venezia', nodeId: getLocalMap('Venezia')!.startNode, scope: 'player', reward: { coins: 50, items: { masterball: 2 } } } },
  })
  disk.writes.length = 0
  return { a, b, finalA, finalB, battle }
}

beforeEach(() => {
  cancelPendingRecoveryCopy(); disk.values.clear(); disk.writes.length = 0; disk.blocked.clear()
  useSaveWriteStatus.getState().clear()
  useBackupRestoreRecoveryStatus.setState({ error: null })
  fixture()
})
afterEach(() => {
  cancelPendingRecoveryCopy(); disk.blocked.clear(); vi.restoreAllMocks()
  useSaveWriteStatus.getState().clear(); useBackupRestoreRecoveryStatus.setState({ error: null })
})

describe('durable complete campaign battle conclusion', () => {
  it.each([false, true])('settles the entire final roster regardless of its order, one write and one publication: %s', async reverse => {
    const { finalA, finalB } = fixture(reverse)
    let publications = 0
    const unsubscribe = useGameStore.subscribe(() => { publications++ })
    const before = useGameStore.getState()
    expect(before.concludiBattaglia('vittoria')).toMatchObject({ ok: true, changed: true })
    unsubscribe()
    const state = useGameStore.getState()
    expect(state.giocatore1.squadra).toEqual(reverse ? [healed(finalB), healed(finalA)] : [healed(finalA), healed(finalB)])
    expect(state.giocatore1.monete).toBe(300 + (getAllenatore(202)?.guadagno ?? 200) + 50)
    expect(state.giocatore1.inventario).toEqual({ revive: 0, masterball: 5 })
    expect(state.giocatore1.allenatoriSconfitti.has(202)).toBe(true)
    expect(state.giocatore2).toEqual(before.giocatore2)
    expect(state.turnoOverworld).toBe(before.turnoOverworld)
    expect(state.battaglia).toBeNull()
    expect(state.interactionProgress).toMatchObject({ pendingBattle: null, completed1: ['prize'], log1: [expect.any(Object)] })
    expect(state.scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: 'Venezia' } })
    expect(writes()).toBe(1); expect(publications).toBe(1)
    const saved = serializeGameState(state)
    expect(JSON.parse(localStorage.getItem(GAME_SAVE_STORAGE_KEY)!).state).toEqual(saved)
    await useGameStore.persist.rehydrate()
    expect(serializeGameState(useGameStore.getState())).toEqual(saved)
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(false)
    expect(writes()).toBe(1)
  })

  it('keeps the complete ended checkpoint and rewards intact on quota failure, then retries exactly once', () => {
    const before = useGameStore.getState(), diskBefore = new Map(disk.values)
    let publications = 0
    const unsubscribe = useGameStore.subscribe(() => { publications++ })
    disk.blocked.add(GAME_SAVE_STORAGE_KEY)
    expect(before.concludiBattaglia('vittoria')).toMatchObject({ ok: false, code: 'save-failed' })
    expect(useGameStore.getState()).toBe(before)
    expect(disk.values).toEqual(diskBefore)
    expect(publications).toBe(0)
    const retry = useSaveWriteStatus.getState().retry!
    expect(useSaveWriteStatus.getState()).toMatchObject({ error: expect.any(String), local: false })
    disk.blocked.clear(); disk.writes.length = 0
    expect(retry()).toBe(true)
    const state = useGameStore.getState()
    expect(state.giocatore1.squadra.map(p => [p.livello, p.hp])).toEqual([[11, calcolaHPMax(pokemon('a', 11, 0))], [6, calcolaHPMax(pokemon('b', 6, 0))]])
    expect(state.giocatore1.monete).toBe(300 + (getAllenatore(202)?.guadagno ?? 200) + 50)
    expect(state.giocatore1.inventario.masterball).toBe(5)
    expect(state.battaglia).toBeNull()
    expect(writes()).toBe(1); expect(publications).toBe(1)
    expect(retry()).toBe(false)
    expect(state.concludiBattaglia('vittoria').ok).toBe(false)
    expect(writes()).toBe(1)
    unsubscribe()
  })

  // 5 dicembre 2026: l'evoluzione avviene in battaglia, il risultato può avere la forma evoluta.
  it('accepts a team member that evolved during the battle and keeps the new species', () => {
    const state = useGameStore.getState(), battle = state.battaglia!, result = [...battle.squadraA!]
    result[0] = { ...result[0], specieId: 2, nome: 'Vyrath' }
    useGameStore.setState({ battaglia: { ...battle, pokemonA: result[0], squadraA: result } })
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(true)
    expect(useGameStore.getState().giocatore1.squadra[0]).toMatchObject({ istanzaId: 'higher-first', specieId: 2 })
    expect(useGameStore.getState().scenaCorrente.scena).not.toBe('evoluzione')
  })

  it.each(['foreign', 'duplicate', 'species', 'level', 'hp', 'cap'] as const)('rejects a malformed %s result without rewards, navigation, save or cleanup', kind => {
    const state = useGameStore.getState(), battle = state.battaglia!, result = [...battle.squadraA!]
    if (kind === 'foreign') result[1] = { ...result[1], istanzaId: 'not-owned' }
    if (kind === 'duplicate') result[1] = result[0]
    if (kind === 'species') result[1] = { ...result[1], specieId: 13 }
    if (kind === 'level') result[1] = { ...result[1], livello: 101 }
    if (kind === 'hp') result[1] = { ...result[1], hp: 1000 }
    if (kind === 'cap') result[0] = { ...result[0], livello: 17 }
    useGameStore.setState({ battaglia: { ...battle, squadraA: result } })
    disk.writes.length = 0
    const before = useGameStore.getState()
    expect(before.concludiBattaglia('vittoria').ok).toBe(false)
    expect(useGameStore.getState()).toBe(before)
    expect(writes()).toBe(0)
  })

  it.each(['unfinished', 'different-outcome', 'league', 'challenge', 'readonly', 'recovery', 'pending'] as const)('rejects %s before changing durable state', kind => {
    const state = useGameStore.getState()
    if (kind === 'unfinished') useGameStore.setState({ battaglia: { ...state.battaglia!, checkpoint: { ...ended, phase: 'player', outcome: null } } })
    if (kind === 'different-outcome') useGameStore.setState({ battaglia: { ...state.battaglia!, checkpoint: { ...ended, outcome: 'sconfitta' } } })
    if (kind === 'league') useGameStore.setState({ battaglia: { ...state.battaglia!, leagueBattle: { runId: 'league', stageIndex: 0, playerId: 1 } } })
    if (kind === 'challenge') useGameStore.setState({ challengeContext: { version: 1 } as never })
    if (kind === 'readonly') vi.spyOn(ownership, 'isCampaignWritable').mockReturnValue(false)
    if (kind === 'recovery') useBackupRestoreRecoveryStatus.setState({ error: 'Journal conflict' })
    if (kind === 'pending') useSaveWriteStatus.setState({ error: 'Previous write failed', local: false })
    disk.writes.length = 0
    const before = useGameStore.getState()
    expect(before.concludiBattaglia('vittoria').ok).toBe(false)
    expect(useGameStore.getState()).toBe(before)
    expect(writes()).toBe(0)
  })

  it.each([false, true])('retains an already committed capture in squad or deposit: boxed=%s', boxed => {
    const state = useGameStore.getState(), lead = pokemon('lead', 5, 7), captured = pokemon('captured', 5, 3)
    useGameStore.setState({ giocatore1: { ...state.giocatore1, squadra: boxed ? [lead] : [lead, captured], deposito: boxed ? { '1:1': captured } : {} },
      interactionProgress: { ...state.interactionProgress, pendingBattle: null },
      battaglia: { ...state.battaglia!, tipo: 'Selvatico', allenatoreId: undefined, pokemonA: lead, pokemonB: captured,
        squadraA: [lead], squadraB: [captured] } })
    disk.writes.length = 0
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(true)
    const after = useGameStore.getState().giocatore1
    // Il deposito non partecipa alla battaglia: solo la squadra viene curata.
    expect([...after.squadra, ...Object.values(after.deposito)]).toEqual([healed(lead), boxed ? captured : healed(captured)])
    expect(after.monete).toBe(300)
    expect(writes()).toBe(1)
  })

  it('restores the deferred evolution and destination from the durable checkpoint', () => {
    const state = useGameStore.getState(), before = pokemon('evolving', 14, 2), result = { ...before, livello: 15 }
    const evolution = { istanzaId: result.istanzaId, oldSpecieId: 1, newSpecieId: 2 }
    useGameStore.setState({ giocatore1: { ...state.giocatore1, squadra: [before] },
      battaglia: { ...state.battaglia!, pokemonA: result, squadraA: [result], checkpoint: { ...ended, evolutions: [evolution] } } })
    disk.writes.length = 0
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(true)
    expect(useGameStore.getState().giocatore1.squadra).toEqual([healed(result)])
    expect(useGameStore.getState().scenaCorrente).toEqual({ scena: 'evoluzione', payload: { evoluzioni: [evolution], luogoRitorno: 'Venezia', giocatoreId: 1 } })
    expect(writes()).toBe(1)
  })

  it('preserves reserves from an old checkpoint without a complete squad array', () => {
    const state = useGameStore.getState(), result = state.battaglia!.squadraA![0]
    const reserve = { ...state.giocatore1.squadra[1], livello: 6 }
    useGameStore.setState({ giocatore1: { ...state.giocatore1, squadra: [state.giocatore1.squadra[0], reserve] },
      battaglia: { ...state.battaglia!, squadraA: undefined } })
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(true)
    expect(useGameStore.getState().giocatore1.squadra).toEqual([healed(result), healed(reserve)])
  })
})

describe('vittoria contro un capopalestra (5 dicembre 2026)', () => {
  function gymFixture(levels: number[], alreadyDefeated = false) {
    const initial = initialGameSave()
    const team = levels.map((level, index) => pokemon(`gym-${index}`, level, calcolaHPMax(pokemon('x', level, 1))))
    const deposit = pokemon('box-1', 9, 1)
    const enemy = pokemon('gym-enemy', 10, 0)
    useGameStore.setState({ ...initial, challengeContext: null, campaignRevision: 0, teamRuleMessage: null,
      giocatore1: { ...initial.giocatore1, squadra: team, deposito: { '1': deposit },
        allenatoriSconfitti: new Set(alreadyDefeated ? [203] : []) },
      battaglia: { tipo: 'NPC', allenatoreId: 203, pokemonA: team[0], pokemonB: enemy, squadraA: team, squadraB: [enemy],
        hpMaxA: calcolaHPMax(team[0]), hpMaxB: calcolaHPMax(enemy), turnoCorrente: 'A', luogoRitorno: 'Venezia', log: [],
        evoluzioneInAttesa: null, checkpoint: ended },
      scenaCorrente: { scena: 'battaglia' },
    })
  }

  it('tutta la squadra sale di un livello, il deposito no; chi arriva al livello 15 evolve', () => {
    gymFixture([10, 14, 100])
    const result = useGameStore.getState().concludiBattaglia('vittoria')
    expect(result.ok).toBe(true)
    expect(result.message).toMatch(/sale di un livello/)
    const state = useGameStore.getState()
    expect(state.giocatore1.squadra.map(p => p.livello)).toEqual([11, 15, 100])
    expect(state.giocatore1.squadra.every(p => p.hp === calcolaHPMax(p))).toBe(true)
    expect(state.giocatore1.deposito['1'].livello).toBe(9)
    expect(state.scenaCorrente).toMatchObject({ scena: 'evoluzione', payload: { evoluzioni: [{ istanzaId: 'gym-1', oldSpecieId: 1, newSpecieId: 2 }] } })
  })

  it('nessun livello in più con una sconfitta o con una palestra già vinta', () => {
    gymFixture([10, 12])
    useGameStore.getState().aggiornaBattaglia({ checkpoint: { ...ended, outcome: 'sconfitta' } })
    expect(useGameStore.getState().concludiBattaglia('sconfitta').ok).toBe(true)
    expect(useGameStore.getState().giocatore1.squadra.map(p => p.livello)).toEqual([10, 12])
    gymFixture([10, 12], true)
    expect(useGameStore.getState().concludiBattaglia('vittoria').ok).toBe(true)
    expect(useGameStore.getState().giocatore1.squadra.map(p => p.livello)).toEqual([10, 12])
  })
})

// 7 dicembre 2026: dopo Ingiustamente «Prosegui» diceva «luogo di ritorno non disponibile» e il gioco restava bloccato.
describe('ritorno da una battaglia in un luogo nascosto', () => {
  const nascondiglio = 'Nascondiglio_Team_Towers'
  function hidden(position: string) {
    const initial = initialGameSave(), a = pokemon('lead', 10, 5)
    const enemy = pokemon('interaction-x-1-0', 5, 0)
    const battle: StatoBattaglia = { tipo: 'NPC', allenatoreId: 267, pokemonA: a, pokemonB: enemy, squadraA: [a], squadraB: [enemy],
      hpMaxA: calcolaHPMax(a), hpMaxB: calcolaHPMax(enemy), turnoCorrente: 'A', luogoRitorno: nascondiglio, log: [], evoluzioneInAttesa: null, checkpoint: ended }
    useGameStore.setState({ ...initial, challengeContext: null, campaignRevision: 0, teamRuleMessage: null,
      giocatore1: { ...initial.giocatore1, squadra: [a] }, battaglia: battle, scenaCorrente: { scena: 'battaglia' },
      posizione1: { ...initial.posizione1, mappaId: 'mappa-principale', luogo: position } })
  }
  it('torna alla mappa del Nascondiglio', () => {
    hidden(nascondiglio)
    expect(useGameStore.getState().concludiBattaglia('vittoria')).toMatchObject({ ok: true })
    expect(useGameStore.getState().scenaCorrente).toEqual({ scena: 'percorso', payload: { luogo: nascondiglio } })
    expect(useGameStore.getState().battaglia).toBeNull()
  })
  it('se il luogo non è raggiungibile chiude comunque la battaglia e torna alla mappa principale', () => {
    hidden('Percorso_9')
    expect(useGameStore.getState().concludiBattaglia('vittoria')).toMatchObject({ ok: true })
    expect(useGameStore.getState().scenaCorrente).toEqual({ scena: 'mappa-principale' })
    expect(useGameStore.getState().battaglia).toBeNull()
  })
})
