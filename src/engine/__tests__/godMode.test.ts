import { describe, expect, it } from 'vitest'
import { calcolaHPMax } from '../battleEngine'
import { godModeAdd, godModeCoins, godModeHeal, godModeHp, godModeLevel, godModeMove, godModeRemove, godModeReplace, godModeSpecies, godModeStatus } from '../godMode'
import type { PokemonIstanza } from '@/types'

const pokemon = (id: string, specieId = 1, livello = 10, hp = 5): PokemonIstanza => ({ istanzaId: id, specieId, nome: 'Vyrath', livello, hp, xp: 0 })
const roster = (squadra: PokemonIstanza[], deposito: Record<string, PokemonIstanza> = {}) => ({ squadra, deposito })

describe('God Mode (5 dicembre 2026)', () => {
  it('limita monete, livello e HP', () => {
    expect(godModeCoins(-5)).toBe(0)
    expect(godModeCoins(1e12)).toBe(99_999_999)
    expect(godModeLevel(pokemon('a'), 300).livello).toBe(100)
    expect(godModeLevel(pokemon('a'), 1).livello).toBe(5)
    expect(godModeHp(pokemon('a'), 999).hp).toBe(calcolaHPMax(pokemon('a')))
  })
  it('chi era a HP pieni resta a HP pieni dopo livello o specie', () => {
    const full = { ...pokemon('a'), hp: calcolaHPMax(pokemon('a')) }
    const raised = godModeLevel(full, 50)
    expect(raised.hp).toBe(calcolaHPMax(raised))
    expect(godModeLevel(pokemon('b'), 50).hp).toBe(5)
    const changed = godModeSpecies(full, 13)
    expect(changed).toMatchObject({ specieId: 13, hp: calcolaHPMax(changed) })
    expect(changed.nome).not.toBe('Vyrath')
    expect(godModeSpecies({ ...full, nome: 'Fido' }, 13).nome).toBe('Fido')
  })
  it('mette, toglie e cura gli status', () => {
    expect(godModeStatus(pokemon('a'), 'Addormentato').stato).toEqual({ tipo: 'Addormentato', turniRimanenti: 3 })
    expect(godModeStatus(godModeStatus(pokemon('a'), 'Paralizzato'), null).stato).toBeUndefined()
    expect(godModeHeal(godModeStatus(pokemon('a'), 'Avvelenato'))).toMatchObject({ hp: calcolaHPMax(pokemon('a')) })
  })
  it('aggiunge, sposta, sostituisce e toglie Arkamon fra squadra e deposito', () => {
    const start = roster([pokemon('a')])
    const added = godModeAdd(start, pokemon('b'), 'squadra')!
    expect(added.squadra.map((p) => p.istanzaId)).toEqual(['a', 'b'])
    const boxed = godModeAdd(added, pokemon('c'), 'deposito')!
    expect(boxed.deposito['1:1'].istanzaId).toBe('c')
    const moved = godModeMove(boxed, 'b')!
    expect(moved.squadra.map((p) => p.istanzaId)).toEqual(['a'])
    expect(Object.values(moved.deposito).map((p) => p.istanzaId).sort()).toEqual(['b', 'c'])
    expect(godModeMove(moved, 'a')).toBeNull()
    const back = godModeMove(moved, 'c')!
    expect(back.squadra.map((p) => p.istanzaId)).toEqual(['a', 'c'])
    expect(godModeReplace(back, { ...pokemon('c'), livello: 70 }).squadra[1].livello).toBe(70)
    expect(godModeRemove(back, 'c').squadra.map((p) => p.istanzaId)).toEqual(['a'])
  })
})
