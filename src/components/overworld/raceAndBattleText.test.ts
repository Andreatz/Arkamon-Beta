import { describe, expect, it, vi } from 'vitest'
import { ALLENATORI, getMossa, MOSSE } from '@/data'
import { emptyArkadexProgress } from '@/arkadex/arkadexModel'
import { raceLeader, raceMetrics } from './raceModel'
import { isMajorBattleMessage } from '@/components/battle/battleMessageWeight'
import { battleMoveDescription } from '@/components/battle/battleMoveFacts'
vi.hoisted(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }))

const gyms = ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra').map((trainer) => trainer.id)
const member = (livello: number) => ({ istanzaId: `p${livello}`, specieId: 1, nome: 'Vyrath', livello, hp: 10, xp: 0 })
const player = (medals: number, levels: number[]) => ({ squadra: levels.map(member), deposito: {}, allenatoriSconfitti: new Set(gyms.slice(0, medals)) })

describe('corsa fra i giocatori', () => {
  it('confronta medaglie, Arkadex e livello medio', () => {
    const metrics = raceMetrics({ giocatore1: player(3, [20, 22]), giocatore2: player(1, [30]), arkadex: { ...emptyArkadexProgress(), caught1: [1, 5], caught2: [9] },
      battaglia: null, giocatoreAttivo: 1 })
    expect(metrics.map((metric) => metric.text)).toEqual([['3/8', '1/8'], ['2', '2'], ['Lv 21', 'Lv 30']])
    expect(metrics[0].share).toBeCloseTo(0.75)
    // Medaglie a G1, livello a G2, Arkadex pari (la squadra conta come catturata): decidono le medaglie.
    expect(raceLeader(metrics)).toBe(1)
  })

  it('a inizio partita è testa a testa', () => {
    const metrics = raceMetrics({ giocatore1: player(0, []), giocatore2: player(0, []), arkadex: emptyArkadexProgress(), battaglia: null, giocatoreAttivo: 1 })
    expect(metrics.every((metric) => metric.share === 0.5)).toBe(true)
    expect(metrics[2].text).toEqual(['—', '—'])
    expect(raceLeader(metrics)).toBeNull()
  })
})

describe('messaggi di battaglia', () => {
  it('KO, catture, livelli, esito ed errori tengono il riquadro grande', () => {
    for (const line of ['Darklaw è KO!', 'Vyrath è esausto!', 'Felyss è stato catturato!', 'Vyrath è salito al livello 21!', 'Hai vinto la battaglia!', "L'avversario manda in campo Darklaw!", 'Oggetto non usato: il browser non può salvare la partita.'])
      expect(isMajorBattleMessage([line]), line).toBe(true)
  })
  it('mosse, danni ed efficacia vanno nel nastro', () => {
    expect(isMajorBattleMessage(['Vyrath usa Soffio!', 'Superefficace!', 'Darklaw perde 12 HP.'])).toBe(false)
    expect(isMajorBattleMessage(['Il tuo Arkamon è pronto. Scegli una mossa.'])).toBe(false)
  })
})

describe('descrizione delle mosse', () => {
  it('descrive attacchi, stati e cure senza l’efficacia', () => {
    const attack = MOSSE.find((move) => !move.effetto && !move.soloStato && (move.dadiPerLivello[20] ?? 0) > 0)!
    const text = battleMoveDescription(attack, 20)
    expect(text).toContain(attack.nome)
    expect(text).toContain(`tipo ${attack.tipo}`)
    expect(text).not.toMatch(/Efficacia|×/)
    const status = MOSSE.find((move) => move.soloStato)!
    expect(battleMoveDescription(status, 20)).toMatch(/al bersaglio/)
    const heal = MOSSE.find((move) => move.effetto === 'CURA_PCT')!
    expect(battleMoveDescription(heal, 20)).toMatch(/Cura/)
  })
  it('dice quando una mossa non fa danni a quel livello', () => {
    expect(battleMoveDescription(getMossa(111)!, 20)).toContain('non infligge danni')
  })
})
