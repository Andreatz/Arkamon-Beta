import { describe, expect, it } from 'vitest'
import inbox from '../../../ui-source/game-art-inbox.json'
import { DOCUMENT_CONTENT } from '@/interactions/documentCatalog'
import { interactionPublicTitle } from '@/interactions/types'
import { PLACE_VIGNETTES } from '../placeVignettes'

// 11 dicembre 2026: illustrazioni dei luoghi (lotto 5), collegate prima che arrivino.
describe('illustrazioni dei luoghi', () => {
  it('ogni titolo esiste fra le interazioni del gioco e ogni illustrazione è un nome atteso nella consegna', () => {
    const titles = new Set(DOCUMENT_CONTENT.interactions.map((entry) => interactionPublicTitle(entry.title)))
    const expected = new Set(Object.values(inbox.files as Record<string, { id?: string }>).map((file) => file.id))
    for (const [title, id] of Object.entries(PLACE_VIGNETTES)) {
      expect(titles.has(title), title).toBe(true)
      expect(expected.has(id), id).toBe(true)
    }
  })
})
