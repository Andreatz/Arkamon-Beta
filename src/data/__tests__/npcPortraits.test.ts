import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import data from '../npcPortraits.json'
import { interactionPortrait, trainerPortrait } from '../npcPortraits'
import { DOCUMENT_CONTENT } from '@/interactions/documentCatalog'

describe('ritratti degli NPC (4 dicembre 2026)', () => {
  it('collega interazioni e allenatori ai ritratti consegnati', () => {
    const byId = (id: string) => DOCUMENT_CONTENT.interactions.find((entry) => entry.id === id)!
    expect(interactionPortrait(byId('doc-percorso-12-ggino'))).toBe('npc-ggino')
    expect(interactionPortrait(byId('doc-percorso-2-aut'))).toBe('npc-aut')
    expect(interactionPortrait(byId('doc-venezia-palestra'))).toBe('trainer-pelle')
    expect(trainerPortrait(203)).toBe('trainer-pelle')
    expect(interactionPortrait(byId('doc-torino-eddy'))).toBe('trainer-bradipop')
    expect(interactionPortrait(byId('doc-torino-paz'))).toBe('trainer-tabernacolo')
    expect(trainerPortrait(231)).toBe('trainer-bradipop')
    expect(trainerPortrait(232)).toBe('trainer-tabernacolo')
    // Un'interazione della regia con un allenatore del Database ne usa il ritratto.
    expect(interactionPortrait({ id: 'regia-prova', action: { kind: 'trainer', trainerId: 203 } })).toBe('trainer-pelle')
  })

  it('collega i ritratti del lotto 3: rivale, Superquattro e personaggi di Roma, Pescara e Foggia', () => {
    expect(trainerPortrait(313)).toBe('trainer-poggio')
    expect(trainerPortrait(340)).toBe('trainer-poggio')
    expect(trainerPortrait(333)).toBe('trainer-fedeasc')
    expect(trainerPortrait(335)).toBe('trainer-paradox')
    expect(trainerPortrait(330)).toBe('npc-lempo')
    // Il vecchio ritratto di Edo era Poggio: Edo resta senza immagine.
    expect(trainerPortrait(256)).toBeUndefined()
  })

  it('ogni ritratto citato esiste in public/ui/npc', () => {
    const portraits = new Set([...Object.values(data.interactions), ...Object.values(data.trainers)])
    expect(portraits.size).toBeGreaterThan(120)
    for (const portrait of portraits) expect(existsSync(`public/ui/npc/${portrait}.webp`), portrait).toBe(true)
  })

  it('ogni ritratto ha il suo pupazzetto in public/ui/npc-figure', () => {
    const portraits = new Set([...Object.values(data.interactions), ...Object.values(data.trainers)])
    for (const portrait of portraits) expect(existsSync(`public/ui/npc-figure/${portrait}.webp`), portrait).toBe(true)
  })
})
