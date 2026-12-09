import { afterEach, describe, expect, it } from 'vitest'
import { isInteractionComplete } from '../runtime'
import { registerSharedInteractions } from '../sharedCompletion'
import { emptyInteractionProgress } from '../types'

describe('interazioni condivise completate prima che lo diventassero (9 dicembre 2026)', () => {
  afterEach(() => registerSharedInteractions([]))

  it('la Casa di Asso registrata solo per il giocatore 1 vale anche per il giocatore 2', () => {
    const progress = { ...emptyInteractionProgress(), completed1: ['doc-torino-casa-asso'] }
    expect(isInteractionComplete(progress, { id: 'doc-torino-casa-asso', scope: 'player' }, 2)).toBe(false)
    registerSharedInteractions([{ id: 'doc-torino-casa-asso', scope: 'shared' }])
    // Il requisito di Eddy e Paz controlla l'id senza conoscere l'ambito: decide il catalogo.
    expect(isInteractionComplete(progress, { id: 'doc-torino-casa-asso', scope: 'player' }, 2)).toBe(true)
    expect(isInteractionComplete(progress, { id: 'doc-torino-casa-asso', scope: 'shared' }, 2)).toBe(true)
  })

  it('un\'interazione personale dell\'altro giocatore resta sua', () => {
    registerSharedInteractions([{ id: 'personale', scope: 'player' }])
    const progress = { ...emptyInteractionProgress(), completed1: ['personale'] }
    expect(isInteractionComplete(progress, { id: 'personale', scope: 'player' }, 2)).toBe(false)
    expect(isInteractionComplete(progress, { id: 'personale', scope: 'player' }, 1)).toBe(true)
  })
})
