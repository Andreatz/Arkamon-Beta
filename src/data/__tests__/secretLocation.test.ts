import { describe, expect, it } from 'vitest'
import { ALLENATORI, getAllenatoriInLuogo } from '@data/index'
import { HIDDEN_LOCATIONS, SECRET_LOCATION_GYM_IDS, canAccessSecretLocation, canEnterHiddenLocation, hasUnlockedSecretLocation, hiddenLocationFrom, isSecretLocationConnection } from '@data/secretLocation'
import { getLocalMap } from '@data/localMaps'

describe('luogo segreto dopo tutte le palestre', () => {
  it('richiede tutti gli otto capipalestra reali del Database', () => {
    const capi = ALLENATORI.filter((a) => a.tipo === 'Capopalestra')
    expect(capi).toHaveLength(8)
    expect(SECRET_LOCATION_GYM_IDS).toEqual(capi.map((a) => a.id))
    expect(hasUnlockedSecretLocation({ allenatoriSconfitti: new Set(SECRET_LOCATION_GYM_IDS) })).toBe(true)
  })

  it.each(ALLENATORI.filter((a) => a.tipo === 'Capopalestra'))('resta chiuso quando manca $nome', (capo) => {
    const altri = ALLENATORI.filter((a) => a.id !== capo.id).map((a) => a.id)
    expect(hasUnlockedSecretLocation({ allenatoriSconfitti: new Set(altri) })).toBe(false)
  })

  it('NPC e rivali sconfitti non sostituiscono una palestra', () => {
    expect(hasUnlockedSecretLocation({ allenatoriSconfitti: new Set() })).toBe(false)
    expect(hasUnlockedSecretLocation({ allenatoriSconfitti: new Set(ALLENATORI.filter((a) => a.tipo !== 'Capopalestra').map((a) => a.id)) })).toBe(false)
  })

  it('il collegamento nascosto porta esclusivamente da Roma alla Lega di Roma e viceversa', () => {
    expect(isSecretLocationConnection('Roma', 'Lega_Roma')).toBe(true)
    expect(isSecretLocationConnection('Lega_Roma', 'Roma')).toBe(true)
    expect(isSecretLocationConnection('Venezia', 'Lega_Roma')).toBe(false)
    expect(isSecretLocationConnection('Lega_Roma', 'Percorso_15')).toBe(false)
    // Percorso 15 è ora Via Vittoria, una strada ordinaria e sempre aperta.
    expect(isSecretLocationConnection('Roma', 'Percorso_15')).toBe(false)
  })

})

describe('luoghi nascosti dei Percorsi 3, 9, 11 e 12', () => {
  const free = [
    ['Percorso_3', 'Leggendario_Percorso_3'],
    ['Percorso_9', 'Nascondiglio_Team_Towers'],
    ['Percorso_11', 'Leggendario_Percorso_11'],
    ['Percorso_12', 'Leggendario_Percorso_12'],
  ] as const

  it.each(free)('%s porta a %s e ritorno, ad accesso libero', (origin, id) => {
    expect(hiddenLocationFrom(origin)?.id).toBe(id)
    expect(isSecretLocationConnection(origin, id)).toBe(true)
    expect(isSecretLocationConnection(id, origin)).toBe(true)
    expect(isSecretLocationConnection('Roma', id)).toBe(false)
    expect(canEnterHiddenLocation({ allenatoriSconfitti: new Set() }, id)).toBe(true)
    expect(canAccessSecretLocation({ allenatoriSconfitti: new Set() }, { mappaId: 'mappa-principale', luogo: id, x: 0, y: 0, direzione: 'S' })).toBe(true)
  })

  it('soltanto la Lega (arena e Sale della Lega) richiede le otto medaglie', () => {
    expect(HIDDEN_LOCATIONS.filter((entry) => entry.requiresAllGyms).map((entry) => entry.id)).toEqual(['Lega_Roma', 'Lega_2'])
    expect(canEnterHiddenLocation({ allenatoriSconfitti: new Set() }, 'Lega_Roma')).toBe(false)
    expect(canEnterHiddenLocation({ allenatoriSconfitti: new Set() }, 'Lega_2')).toBe(false)
  })

  it('nessun contenuto inventato: niente allenatori né passaggi da altri luoghi', () => {
    for (const entry of HIDDEN_LOCATIONS) {
      expect(getAllenatoriInLuogo(entry.id)).toEqual([])
      expect(ALLENATORI.some((trainer) => trainer.luogo === entry.id)).toBe(false)
    }
    // Dal 23 novembre 2026 i luoghi leggendari e il nascondiglio hanno la rete di pallini; dall'8 dicembre anche la Lega di Roma.
    expect(HIDDEN_LOCATIONS.filter((entry) => !getLocalMap(entry.id)).map((entry) => entry.id)).toEqual([])
    expect(hiddenLocationFrom('Venezia')).toBeUndefined()
    // 1° dicembre 2026: la Parte 2 del Percorso 15 si raggiunge dalla Parte 1.
    expect(hiddenLocationFrom('Percorso_15')?.id).toBe('Via_Vittoria_3')
  })

  it('la posizione deve coincidere con il luogo richiesto', () => {
    const position = { mappaId: 'mappa-principale', luogo: 'Leggendario_Percorso_3', x: 0, y: 0, direzione: 'S' as const }
    expect(canAccessSecretLocation({ allenatoriSconfitti: new Set() }, position, 'Leggendario_Percorso_11')).toBe(false)
  })
})
