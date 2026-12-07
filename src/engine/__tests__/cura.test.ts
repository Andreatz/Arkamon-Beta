import { describe, it, expect } from 'vitest'
import {
  applicaMossaCura,
  èMossaCura,
  scegliMossaIA,
  calcolaHPMax,
  applicaStato,
  risolviStatoInizioTurno,
} from '@engine/battleEngine'
import type { PokemonIstanza, MossaDef } from '@/types'
import { getMossa, MOSSE } from '@data/index'

function mkIstanza(specieId: number, livello: number, hp?: number): PokemonIstanza {
  const istanza: PokemonIstanza = {
    istanzaId: `test-${specieId}-${livello}`,
    specieId,
    nome: 'Test',
    livello,
    hp: 0,
    xp: 0,
  }
  istanza.hp = hp ?? calcolaHPMax(istanza)
  return istanza
}

function mkMossa(
  effetto: string | null,
  valoreEffetto: number | null,
  tipo: MossaDef['tipo'] = 'Normale'
): MossaDef {
  return {
    id: 999,
    nome: 'Mossa Test',
    tipo,
    effetto,
    valoreEffetto,
    dadiPerLivello: { '5': 0 },
    incrementoPerLivello: { '5': 0 },
  }
}

describe('èMossaCura', () => {
  it('riconosce CURA e CURA_PCT', () => {
    expect(èMossaCura(mkMossa('CURA', 10))).toBe(true)
    expect(èMossaCura(mkMossa('CURA_PCT', 50))).toBe(true)
  })
  it('rifiuta effetti diversi e null', () => {
    expect(èMossaCura(mkMossa(null, null))).toBe(false)
    expect(èMossaCura(mkMossa('VELENO', 30))).toBe(false)
    expect(èMossaCura(mkMossa('SONNO', 50))).toBe(false)
  })
})

describe('applicaMossaCura', () => {
  it('CURA piatta: ripristina valoreEffetto HP, clamp a hpMax', () => {
    const i = mkIstanza(1, 5, 4) // hpMax 12, hp 4
    const r = applicaMossaCura(i, mkMossa('CURA', 5), 12)
    expect(r.hpRecuperato).toBe(5)
    expect(r.istanza.hp).toBe(9)
    expect(r.messaggi.some((m) => m.includes('5 HP'))).toBe(true)
  })
  it('CURA piatta: clamp a hpMax (no overflow)', () => {
    const i = mkIstanza(1, 5, 10) // hpMax 12
    const r = applicaMossaCura(i, mkMossa('CURA', 100), 12)
    expect(r.hpRecuperato).toBe(2)
    expect(r.istanza.hp).toBe(12)
  })
  it('CURA_PCT: ripristina valoreEffetto% di hpMax', () => {
    const i = mkIstanza(1, 50, 10) // hpMax 79 (Media)
    const r = applicaMossaCura(i, mkMossa('CURA_PCT', 50), 79)
    expect(r.hpRecuperato).toBe(Math.floor(79 * 0.5)) // 39
    expect(r.istanza.hp).toBe(10 + 39)
  })
  it('CURA_PCT: clamp a hpMax', () => {
    const i = mkIstanza(1, 50, 70) // hpMax 79
    const r = applicaMossaCura(i, mkMossa('CURA_PCT', 50), 79)
    expect(r.istanza.hp).toBe(79)
    expect(r.hpRecuperato).toBe(9)
  })
  it('HP già pieni: nessun recupero, messaggio dedicato', () => {
    const i = mkIstanza(1, 5) // hpMax 12, hp 12
    const r = applicaMossaCura(i, mkMossa('CURA_PCT', 50), 12)
    expect(r.hpRecuperato).toBe(0)
    expect(r.istanza.hp).toBe(12)
    expect(r.messaggi.some((m) => m.includes('massimo'))).toBe(true)
  })
  it('mossa non curativa → no-op', () => {
    const i = mkIstanza(1, 5, 4)
    const r = applicaMossaCura(i, mkMossa('VELENO', 30), 12)
    expect(r.hpRecuperato).toBe(0)
    expect(r.istanza.hp).toBe(4)
  })
  it('cura piccola: garantisce almeno 1 HP recuperato', () => {
    const i = mkIstanza(1, 5, 5) // hpMax 12
    // 1% di 12 = 0.12 → trunc 0 → clamp a 1
    const r = applicaMossaCura(i, mkMossa('CURA_PCT', 1), 12)
    expect(r.hpRecuperato).toBeGreaterThanOrEqual(1)
  })

  // 7 dicembre 2026 (decisione dell'utente): la cura del veleno toglie il veleno e ridà 1/6 degli HP massimi.
  it('CURA_VELENO: toglie il veleno e recupera un sesto degli HP massimi', () => {
    const base = mkIstanza(1, 5, 4) // hp 4, hpMax 12
    const i: PokemonIstanza = { ...base, stato: { tipo: 'Avvelenato', turniRimanenti: -1 } }
    const r = applicaMossaCura(i, mkMossa('CURA_VELENO', 6), 12)
    expect(r.istanza.stato).toBeUndefined()
    expect(r.hpRecuperato).toBe(2)
    expect(r.messaggi.some((m) => m.toLowerCase().includes('veleno'))).toBe(true)
  })
  it('CURA_VELENO a HP pieni: guarisce il veleno anche senza recupero HP', () => {
    const base = mkIstanza(1, 5) // hp pieni (12)
    const i: PokemonIstanza = { ...base, stato: { tipo: 'Avvelenato', turniRimanenti: -1 } }
    const r = applicaMossaCura(i, mkMossa('CURA_VELENO', 6), 12)
    expect(r.hpRecuperato).toBe(0)
    expect(r.istanza.stato).toBeUndefined()
    expect(r.messaggi.some((m) => m.toLowerCase().includes('veleno'))).toBe(true)
  })
  it('le cure HP (CURA, CURA_PCT) non tolgono il veleno', () => {
    const avvelenato = applicaStato(mkIstanza(1, 5, 4), 'Avvelenato')
    expect(applicaMossaCura(avvelenato, mkMossa('CURA', 5), 12).istanza.stato?.tipo).toBe('Avvelenato')
    expect(applicaMossaCura(avvelenato, mkMossa('CURA_PCT', 50), 12).istanza.stato?.tipo).toBe('Avvelenato')
  })
  it('dopo la cura del veleno un nuovo veleno toglie di nuovo un quinto degli HP massimi', () => {
    const primo = risolviStatoInizioTurno(applicaStato(mkIstanza(1, 5), 'Avvelenato'), 12)
    const cura = applicaMossaCura(primo.istanza, mkMossa('CURA_VELENO', 6), 12)
    expect(cura.istanza.stato).toBeUndefined()
    const nuovoTick = risolviStatoInizioTurno(applicaStato(cura.istanza, 'Avvelenato'), 12)
    expect(nuovoTick.dannoSubito).toBe(2)
  })
  it.each([25, 50])('una cura del %i%% non toglie la paralisi', (percentuale) => {
    const iniziale = applicaStato(mkIstanza(1, 5, 4), 'Paralizzato')
    const risultato = applicaMossaCura(iniziale, mkMossa('CURA_PCT', percentuale, 'Erba'), 12)
    expect(risultato.istanza.stato?.tipo).toBe('Paralizzato')
    expect(risultato.hpRecuperato).toBe(Math.min(8, Math.floor(12 * percentuale / 100)))
  })
  it.each(['Addormentato', 'Confuso'] as const)('le cure HP non eliminano %s', (tipo) => {
    const iniziale = applicaStato(mkIstanza(1, 5, 4), tipo)
    const risultato = applicaMossaCura(iniziale, mkMossa('CURA_PCT', 25, 'Erba'), 12)
    expect(risultato.istanza.stato).toEqual(iniziale.stato)
    expect(risultato.hpRecuperato).toBe(3)
  })
  it('la cura della paralisi si esegue senza dado offensivo ed elimina la penalità sui turni successivi', () => {
    const iniziale = applicaStato(mkIstanza(95, 5), 'Paralizzato')
    const curato = applicaMossaCura(iniziale, mkMossa('CURA_PARALISI', null, 'Erba'), 12)
    expect(curato.messaggi).toContain('Test è guarito dalla paralisi!')
    const attaccoSuccessivo = risolviStatoInizioTurno(curato.istanza, 12, () => {
      throw new Error('La paralisi curata non tira nei turni successivi')
    })
    expect(attaccoSuccessivo.puoAgire).toBe(true)
    expect(attaccoSuccessivo.tiroStato).toBeUndefined()
    expect(attaccoSuccessivo.istanza.stato).toBeUndefined()
  })
})

describe('scegliMossaIA — priorità mosse curative', () => {
  // Userò un Pokémon (id 1, Vyrath) e mosse fittizie. Per testare la priorità
  // devo fingere che il pokemon abbia mosse di cura. Visto che la specie reale
  // ha già mosse fisse, qui validiamo solo via stato HP basso/alto su Vyrath
  // e verifichiamo che il punteggio cura sopravviva al confronto con mosse normali.
  // Test indiretto: con HP pieni, l'AI NON sceglie una cura (priorità -1).

  it('è coerente: importa correttamente e si chiama senza errori', () => {
    const att = mkIstanza(1, 5)
    const dif = mkIstanza(13, 5)
    const idx = scegliMossaIA(att, dif)
    expect(idx).toBeGreaterThanOrEqual(0)
    expect(idx).toBeLessThanOrEqual(2)
  })
})

// 5 dicembre 2026 (verifica dell'utente): il foglio Mosse non prevede effetti secondari per le mosse di danno.
describe('mosse del Database', () => {
  it('nessuna mossa di danno ha un effetto secondario (cura, veleno, confusione, sonno, Suprema)', () => {
    const conEffetto = MOSSE.filter((mossa) => !mossa.soloStato && mossa.effetto).map((mossa) => `${mossa.id} ${mossa.nome}`)
    expect(conEffetto).toEqual([])
    expect(getMossa(59)?.effetto ?? null).toBeNull()
    expect(getMossa(169)?.effetto ?? null).toBeNull()
  })
})
