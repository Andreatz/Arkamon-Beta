import { describe, it, expect } from 'vitest'
import { consumaAzione, nuovoTurno, puoInteragire, turnoDopoInterazione } from '@engine/turnoOverworld'
import type { StatoTurnoOverworld } from '@/types'

describe('consumaAzione', () => {
  const base: StatoTurnoOverworld = { giocatoreAttivo: 1, azioniRimaste: 2 }
  it('movimento decrementa di 1', () => {
    expect(consumaAzione(base, 'movimento')).toEqual({
      giocatoreAttivo: 1,
      azioniRimaste: 1,
    })
  })
  it('movimento → movimento → 0', () => {
    const dopo1 = consumaAzione(base, 'movimento')
    const dopo2 = consumaAzione(dopo1, 'movimento')
    expect(dopo2.azioniRimaste).toBe(0)
  })
  it('interazione consuma una sola azione e lascia solo un movimento (5 dicembre 2026)', () => {
    const dopo = consumaAzione(base, 'interazione')
    expect(dopo).toEqual({ giocatoreAttivo: 1, azioniRimaste: 1, interazioneUsata: true })
    expect(puoInteragire(dopo, 1)).toBe(false)
    expect(consumaAzione(dopo, 'movimento')).toEqual({ giocatoreAttivo: 1, azioniRimaste: 0, interazioneUsata: true })
  })
  it('dopo l’interazione il turno passa solo quando non restano azioni', () => {
    expect(turnoDopoInterazione(base, 1)).toEqual({ giocatoreAttivo: 1, azioniRimaste: 1, interazioneUsata: true })
    expect(turnoDopoInterazione({ giocatoreAttivo: 1, azioniRimaste: 1 }, 1)).toEqual(nuovoTurno(1))
    expect(puoInteragire(base, 1)).toBe(true)
    expect(puoInteragire(base, 2)).toBe(false)
  })
  it('interazione con 1 azione rimasta → 0 (non va negativo)', () => {
    const stato: StatoTurnoOverworld = { giocatoreAttivo: 2, azioniRimaste: 1 }
    expect(consumaAzione(stato, 'interazione').azioniRimaste).toBe(0)
  })
  it('movimento con 0 azioni resta a 0 (clamp)', () => {
    const stato: StatoTurnoOverworld = { giocatoreAttivo: 1, azioniRimaste: 0 }
    expect(consumaAzione(stato, 'movimento').azioniRimaste).toBe(0)
  })
  it('non muta lo stato di input (immutabilità)', () => {
    consumaAzione(base, 'movimento')
    expect(base.azioniRimaste).toBe(2)
  })
})

describe('nuovoTurno', () => {
  it('da giocatore 1 passa a 2 con 2 azioni', () => {
    expect(nuovoTurno(1)).toEqual({ giocatoreAttivo: 2, azioniRimaste: 2 })
  })
  it('da giocatore 2 passa a 1 con 2 azioni', () => {
    expect(nuovoTurno(2)).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
  })
})
