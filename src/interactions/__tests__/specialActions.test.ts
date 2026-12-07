import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import { useInteractionStore } from '../interactionStore'
import { emptyInteractionProgress, emptyLoss, newInteractionDefinition, type InteractionDefinition } from '../types'
import { applyHeldTurnStart, resolveConfiguredInteraction } from '../runtime'
import { validateInteraction } from '../schema'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

const map = getLocalMap('Venezia')!
const neighbour = map.roads.find((road) => road.from === map.startNode)?.to ?? map.roads.find((road) => road.to === map.startNode)!.from
const store = () => useGameStore.getState()

function entry(id: string, patch: Partial<InteractionDefinition> = {}, nodeId = map.startNode): InteractionDefinition {
  return { ...newInteractionDefinition(map.id, nodeId, id), title: `Prova ${id}`, ...patch }
}
function save(definition: InteractionDefinition) {
  expect(useInteractionStore.getState().saveInteraction(definition)).toBeNull()
}

describe('nuove azioni delle interazioni (29 novembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    const state = store()
    useGameStore.setState({
      giocatore1: { ...state.giocatore1, nome: 'Maggi', monete: 300, inventario: { potion: 3 }, squadra: [creaIstanza(1, 5)!] },
      giocatore2: { ...state.giocatore2, nome: 'Melia', monete: 100, squadra: [creaIstanza(5, 5)!] },
      posizione1: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' },
      posizione2: { mappaId: 'mappa-principale', luogo: 'Percorso_1', x: 0, y: 0, direzione: 'S' },
      posizioniLocali1: { [map.id]: map.startNode }, posizioniLocali2: {},
      giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      interactionProgress: emptyInteractionProgress(),
    })
    useInteractionStore.setState({ interactions: [], roadBlocks: [] })
  })

  it('i premi assegnano ogni oggetto, non solo il Sacchettino Supremo', () => {
    save(entry('premio', { reward: { coins: 0, items: { potion: 2 } } }))
    expect(store().eseguiInterazioneConfigurata(1, 'premio').ok).toBe(true)
    expect(store().giocatore1.inventario.potion).toBe(5)
  })

  it('il fermo chiude il turno e fa saltare il turno successivo del giocatore', () => {
    save(entry('carcere', { action: { kind: 'hold', turns: 1 }, repeatable: true, dialogue: 'Le guardie ti fermano.' }))
    const result = store().eseguiInterazioneConfigurata(1, 'carcere')
    expect(result).toMatchObject({ ok: true, message: 'Le guardie ti fermano. Resti fermo per il prossimo turno.' })
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 2, azioniRimaste: 2 })
    expect(store().interactionProgress.heldTurns1).toBe(1)
    // Il turno accodato passa a Melia; quando Melia passa, il turno di Maggi comincia senza azioni.
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().giocatoreAttivo).toBe(2)
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 0 })
    expect(store().interactionProgress.heldTurns1).toBeUndefined()
    expect(store().avvisoInterazione?.[0]).toMatchObject({ playerId: 1, title: 'Turno saltato' })
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(false)
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().passaTurnoMappaLocale()).toBe(true)
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
  })

  it('il turno saltato è una funzione pura che ignora i turni non cambiati', () => {
    const progress = { ...emptyInteractionProgress(), heldTurns2: 2 }
    const previous = { turnoOverworld: { giocatoreAttivo: 1 as const, azioniRimaste: 0 } }
    const started = applyHeldTurnStart(previous, { turnoOverworld: { giocatoreAttivo: 2, azioniRimaste: 2 }, interactionProgress: progress, giocatoreAttivo: 2 })
    expect(started?.patch).toEqual({ turnoOverworld: { giocatoreAttivo: 2, azioniRimaste: 0 }, interactionProgress: { ...emptyInteractionProgress(), heldTurns2: 1 } })
    expect(started?.notice.message).toContain('ne resta un altro')
    expect(applyHeldTurnStart(previous, { ...previous, interactionProgress: progress, giocatoreAttivo: 1 })).toBeNull()
  })

  it('il viaggio a pagamento porta su un pallino di un altro luogo e conclude il turno', () => {
    const cagliari = getLocalMap('Cagliari')!
    const destination = cagliari.nodes[3].id
    save(entry('traghetto', { action: { kind: 'travel', mapId: 'Cagliari', nodeId: destination }, cost: { coins: 120, items: {} }, repeatable: true }))
    expect(store().eseguiInterazioneConfigurata(1, 'traghetto').ok).toBe(true)
    const state = store()
    expect(state.giocatore1.monete).toBe(180)
    expect(state.posizione1.luogo).toBe('Cagliari')
    expect(state.posizioniLocali1.Cagliari).toBe(destination)
    expect(state.scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: 'Cagliari' } })
    expect(state.turnoOverworld.giocatoreAttivo).toBe(2)
  })

  it('il furto toglie una percentuale delle monete e solo gli oggetti posseduti', () => {
    save(entry('ladro', { action: { kind: 'penalty', loss: { coins: 10, coinsPercent: 50, items: { potion: 5 } } } }))
    expect(store().eseguiInterazioneConfigurata(1, 'ladro').message).toBe('Perdi 160 monete, 3 × Pozione.')
    expect(store().giocatore1.monete).toBe(140)
    expect(store().giocatore1.inventario.potion).toBe(0)
  })

  it('la prova col dado premia la riuscita e applica perdita e fermo al fallimento', () => {
    const check = entry('serratura', {
      reward: { coins: 50, items: {} },
      action: { kind: 'check', die: 20, target: 12, successText: 'La porta cede.', failureText: 'La serratura resiste.', failure: { ...emptyLoss(), coins: 30 }, failureHoldTurns: 1 },
    })
    const success = resolveConfiguredInteraction(store(), check, 1, () => .7)
    expect(success.message).toBe('Tiro d20: 15 (serve 12 o più) · riuscita. La porta cede.')
    expect(success.patch?.giocatore1?.monete).toBe(350)
    const failure = resolveConfiguredInteraction(store(), check, 1, () => .1)
    expect(failure.message).toBe('Tiro d20: 3 (serve 12 o più) · fallita. La serratura resiste. Perdi 30 monete. Resti fermo per il prossimo turno.')
    expect(failure.patch?.giocatore1?.monete).toBe(270)
    expect(failure.patch?.interactionProgress?.heldTurns1).toBe(1)
  })

  it('un evento all’arrivo parte col movimento, una volta sola, senza consumare altre azioni', () => {
    save(entry('benvenuto', { trigger: 'arrival', dialogue: 'Un gondoliere ti saluta.', reward: { coins: 20, items: {} } }, neighbour))
    expect(store().eseguiInterazioneConfigurata(1, 'benvenuto')).toMatchObject({ ok: false })
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(true)
    let state = store()
    expect(state.turnoOverworld).toEqual({ giocatoreAttivo: 1, azioniRimaste: 1 })
    expect(state.giocatore1.monete).toBe(320)
    expect(state.avvisoInterazione).toEqual([{ playerId: 1, title: 'Prova benvenuto', message: 'Un gondoliere ti saluta.' }])
    state.chiudiAvvisoInterazione()
    expect(store().muoviAvatarMappaLocale(1, map.id, map.startNode)).toBe(true)
    useGameStore.setState({ turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 } })
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(true)
    state = store()
    expect(state.giocatore1.monete).toBe(320)
    expect(state.avvisoInterazione).toBeNull()
  })

  it('l’evento con entrambi i giocatori aspetta che anche l’altro sia nel luogo', () => {
    save(entry('telefonata', { trigger: 'arrival', arrivalNeedsBothPlayers: true, dialogue: 'Squilla il telefono: è il Prof.' }, neighbour))
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(true)
    expect(store().avvisoInterazione).toBeNull()
    useGameStore.setState({ posizione2: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' } })
    expect(store().muoviAvatarMappaLocale(1, map.id, map.startNode)).toBe(true)
    useGameStore.setState({ turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 } })
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(true)
    expect(store().avvisoInterazione?.[0].message).toBe('Squilla il telefono: è il Prof.')
  })

  it('un fermo all’arrivo chiude subito il turno', () => {
    save(entry('trappola', { trigger: 'arrival', action: { kind: 'hold', turns: 2 } }, neighbour))
    expect(store().muoviAvatarMappaLocale(1, map.id, neighbour)).toBe(true)
    expect(store().turnoOverworld).toEqual({ giocatoreAttivo: 2, azioniRimaste: 2 })
    expect(store().interactionProgress.heldTurns1).toBe(2)
  })

  it('lo schema rifiuta combinazioni impossibili', () => {
    expect(validateInteraction(entry('a', { trigger: 'arrival', cost: { coins: 5, items: {} } }))).toContain('non ha un costo')
    expect(validateInteraction(entry('b', { trigger: 'arrival', action: { kind: 'encounter', speciesId: 1, level: 5 } }))).toContain('In automatico')
    expect(validateInteraction(entry('c', { action: { kind: 'travel', mapId: map.id, nodeId: map.startNode } }))).toContain('altro luogo')
    // 7 dicembre 2026: i luoghi nascosti liberi si raggiungono in viaggio (teletrasporti dell'Etna); la Lega no.
    expect(validateInteraction(entry('d', { action: { kind: 'travel', mapId: 'Leggendario_Percorso_3', nodeId: getLocalMap('Leggendario_Percorso_3')!.startNode } }))).toBeNull()
    expect(validateInteraction(entry('d', { action: { kind: 'travel', mapId: 'Lega_2', nodeId: getLocalMap('Lega_2')!.startNode } }))).toContain('Lega')
    expect(validateInteraction(entry('e', { action: { kind: 'penalty', loss: emptyLoss() } }))).toContain('perde il giocatore')
    expect(validateInteraction(entry('f', { action: { kind: 'check', die: 6, target: 7, successText: '', failureText: '', failure: emptyLoss(), failureHoldTurns: 0 } }))).toContain('d6 o un d20')
    expect(validateInteraction(entry('g', { arrivalNeedsBothPlayers: true }))).toContain('solo per gli eventi')
    expect(validateInteraction(entry('h', { action: { kind: 'hold', turns: 2 }, repeatable: true }))).toBeNull()
  })
})
